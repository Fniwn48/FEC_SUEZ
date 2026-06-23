"""Vues et viewsets de l'API FEC (toutes ouvertes pour l'instant)."""

import uuid

from django.core.files.storage import default_storage
from django.db.models import Count
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from rest_framework.views import APIView

from .deletion_tasks import execute_cascade_delete, get_delete_progress, start_cascade_delete
from .storage import generate_fec_download_url
from .models import (
    BusinessUnit,
    FECFile,
    Siren,
    SirenBusinessUnit,
    User,
)
from .serializers import (
    BusinessUnitSerializer,
    FECFileSerializer,
    FECFileUploadSerializer,
    SirenBusinessUnitSerializer,
    SirenSerializer,
    UserSerializer,
)


class BusinessUnitViewSet(viewsets.ModelViewSet):
    """CRUD complet sur les Business Units."""

    queryset = BusinessUnit.objects.all()
    serializer_class = BusinessUnitSerializer


class SirenViewSet(viewsets.ModelViewSet):
    """CRUD complet sur les SIREN."""

    queryset = Siren.objects.all()
    serializer_class = SirenSerializer


class SirenBusinessUnitViewSet(viewsets.ModelViewSet):
    """CRUD complet sur les liaisons SIREN / Business Unit."""

    queryset = SirenBusinessUnit.objects.select_related(
        "siren", "business_unit"
    ).all()
    serializer_class = SirenBusinessUnitSerializer

    def destroy(self, request, *args, **kwargs):
        """Suppression synchrone en cascade (sans suivi de progression)."""
        instance = self.get_object()
        task_id = str(uuid.uuid4())
        execute_cascade_delete(task_id, str(instance.id))
        progress = get_delete_progress(task_id)
        if progress and progress["status"] == "completed":
            return Response(status=status.HTTP_204_NO_CONTENT)
        detail = (progress or {}).get("error") or "Échec de la suppression."
        return Response({"detail": detail}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    @action(detail=True, methods=["post"], url_path="delete-cascade")
    def delete_cascade(self, request, pk=None):
        """Lance une suppression en cascade avec suivi de progression."""
        instance = self.get_object()
        task_id, initial = start_cascade_delete(str(instance.id))
        return Response({"task_id": task_id, **initial}, status=status.HTTP_202_ACCEPTED)

    @action(
        detail=False,
        methods=["get"],
        url_path=r"delete-progress/(?P<task_id>[0-9a-f-]+)",
    )
    def delete_progress(self, request, task_id=None):
        """Retourne l'avancement d'une suppression en cascade."""
        progress = get_delete_progress(task_id)
        if progress is None:
            return Response(
                {"detail": "Tâche de suppression introuvable ou expirée."},
                status=status.HTTP_404_NOT_FOUND,
            )
        return Response(progress)


class UserViewSet(
    mixins.CreateModelMixin,
    mixins.RetrieveModelMixin,
    mixins.DestroyModelMixin,
    mixins.ListModelMixin,
    viewsets.GenericViewSet,
):
    """Ajout, suppression et consultation des utilisateurs.

    La modification n'est volontairement pas exposée.
    """

    queryset = User.objects.all()
    serializer_class = UserSerializer


class FECFilePagination(PageNumberPagination):
    page_size = 15
    page_size_query_param = "page_size"
    max_page_size = 100


class FECFileViewSet(
    mixins.RetrieveModelMixin,
    mixins.ListModelMixin,
    viewsets.GenericViewSet,
):
    """Consultation, recherche, upload et téléchargement des fichiers FEC."""

    serializer_class = FECFileSerializer
    pagination_class = FECFilePagination

    def get_queryset(self):
        queryset = (
            FECFile.objects.select_related(
                "siren_business_unit",
                "siren_business_unit__siren",
                "siren_business_unit__business_unit",
            )
            .all()
            .order_by("-created_at")
        )

        params = self.request.query_params

        siren = params.get("siren")
        if siren:
            queryset = queryset.filter(siren__icontains=siren.strip())

        business_unit = params.get("business_unit")
        if business_unit:
            queryset = queryset.filter(
                siren_business_unit__business_unit_id=business_unit
            )

        # `year` filtre sur l'année de la date de clôture (utilisé par le front).
        year = params.get("year")
        if year:
            queryset = queryset.filter(closing_date__year=year)

        # `closing_date` filtre sur une date de clôture exacte (AAAA-MM-JJ).
        closing_date = params.get("closing_date")
        if closing_date:
            queryset = queryset.filter(closing_date=closing_date)

        return queryset

    @action(detail=False, methods=["post"])
    def upload(self, request):
        """Upload d'un fichier FEC.

        Reçoit ``file``, ``siren_bu_id``, ``closing_date`` et un éventuel
        ``replace``. Le nom métier ``{SIREN}FEC{AAAAMMJJ}`` est généré par le
        système ; l'extension originale du fichier uploadé est ajoutée côté
        serveur pour le stockage Azure et le téléchargement uniquement.

        Règle métier : une seule version de fichier par combinaison
        (SIREN + BU + année de clôture). Si un fichier existe déjà :
        - sans ``replace`` : on renvoie une demande de confirmation (409) ;
        - avec ``replace=true`` : on supprime l'ancien fichier puis on stocke
          le nouveau.
        """
        serializer = FECFileUploadSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        upload = serializer.validated_data["file"]
        siren_bu = serializer.validated_data["siren_bu_id"]
        closing_date = serializer.validated_data["closing_date"]
        replace = serializer.validated_data.get("replace", False)

        siren_value = siren_bu.siren.siren
        filename = FECFile.build_filename(siren_value, closing_date)
        file_extension = FECFile.extract_extension(getattr(upload, "name", ""))
        storage_filename = f"{filename}{file_extension}"

        # Fichier(s) existant(s) pour la même combinaison (SIREN + BU + année).
        existing_qs = FECFile.objects.filter(
            siren_business_unit=siren_bu,
            closing_date__year=closing_date.year,
        )

        if existing_qs.exists() and not replace:
            existing = existing_qs.first()
            return Response(
                {
                    "confirmation_required": True,
                    "detail": (
                        f"Un fichier FEC existe déjà pour le SIREN "
                        f"{siren_value}, la Business Unit "
                        f"{siren_bu.business_unit.code} et l'année "
                        f"{closing_date.year} (« {existing.filename} »). "
                        f"Confirmez le remplacement pour continuer."
                    ),
                    "existing_filename": existing.filename,
                },
                status=status.HTTP_409_CONFLICT,
            )

        # Remplacement confirmé : suppression de l'ancien fichier (blob + base).
        if existing_qs.exists() and replace:
            for old in existing_qs:
                try:
                    if old.blob_path:
                        default_storage.delete(old.blob_path)
                except Exception:  # pragma: no cover - dépend du backend
                    pass
                old.delete()

        # Chemin du blob : nom métier + extension originale pour le stockage Azure.
        blob_path = (
            f"{siren_value}/{siren_bu.business_unit.code}/{storage_filename}"
        )
        saved_path = default_storage.save(blob_path, upload)

        fec_file = FECFile(
            siren_business_unit=siren_bu,
            blob_path=saved_path,
            closing_date=closing_date,
            file_extension=file_extension,
        )
        fec_file.save()

        output = FECFileSerializer(fec_file, context=self.get_serializer_context())
        return Response(output.data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["get"])
    def download(self, request, pk=None):
        """Retourne une URL SAS temporaire (lecture seule) pour télécharger le fichier FEC."""
        fec_file = self.get_object()
        try:
            sas_url = generate_fec_download_url(
                fec_file.blob_path, fec_file.storage_filename
            )
        except Exception:  # pragma: no cover - dépend du backend de stockage
            return Response(
                {
                    "detail": (
                        "Impossible de générer un lien de téléchargement sécurisé."
                    )
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        return Response(
            {"filename": fec_file.storage_filename, "sas_url": sas_url}
        )


class DashboardStatsView(APIView):
    """Statistiques du tableau de bord."""

    def get(self, request):
        fec_files = (
            FECFile.objects.select_related(
                "siren_business_unit",
                "siren_business_unit__siren",
                "siren_business_unit__business_unit",
            )
            .all()
            .order_by("-created_at")
        )

        data = {
            "total_fec": FECFile.objects.count(),
            "total_siren": Siren.objects.count(),
            "total_bu": BusinessUnit.objects.count(),
            "fec_files": FECFileSerializer(
                fec_files, many=True, context={"request": request}
            ).data,
        }
        return Response(data)
