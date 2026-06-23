"""Serializers DRF pour l'API FEC."""

from rest_framework import serializers
from rest_framework.validators import UniqueTogetherValidator, UniqueValidator

from .models import (
    BusinessUnit,
    FECFile,
    Siren,
    SirenBusinessUnit,
    User,
)


class BusinessUnitSerializer(serializers.ModelSerializer):
    # Le code est généré automatiquement à partir du nom : en lecture seule.
    class Meta:
        model = BusinessUnit
        fields = ["id", "name", "code", "created_at", "updated_at"]
        read_only_fields = ["id", "code", "created_at", "updated_at"]


class SirenSerializer(serializers.ModelSerializer):
    class Meta:
        model = Siren
        fields = ["id", "siren", "created_at", "updated_at"]
        read_only_fields = ["id", "created_at", "updated_at"]


class SirenBusinessUnitSerializer(serializers.ModelSerializer):
    # Champs en lecture seule pour faciliter l'affichage côté frontend.
    siren_value = serializers.CharField(source="siren.siren", read_only=True)
    bu_code = serializers.CharField(source="business_unit.code", read_only=True)
    bu_name = serializers.CharField(source="business_unit.name", read_only=True)

    class Meta:
        model = SirenBusinessUnit
        fields = [
            "id",
            "siren",
            "business_unit",
            "siren_value",
            "bu_code",
            "bu_name",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]
        validators = [
            UniqueTogetherValidator(
                queryset=SirenBusinessUnit.objects.all(),
                fields=["siren", "business_unit"],
                message=(
                    "Cette combinaison SIREN / Business Unit existe déjà "
                    "dans le référentiel."
                ),
            )
        ]


class UserSerializer(serializers.ModelSerializer):
    sso_id = serializers.CharField(
        required=False,
        allow_blank=True,
        validators=[
            UniqueValidator(
                queryset=User.objects.all(),
                message="Un utilisateur avec cet identifiant SSO existe déjà.",
            )
        ],
    )
    email = serializers.EmailField(
        validators=[
            UniqueValidator(
                queryset=User.objects.all(),
                message="Un utilisateur avec cette adresse email existe déjà.",
            )
        ]
    )

    class Meta:
        model = User
        fields = [
            "id",
            "sso_id",
            "email",
            "first_name",
            "last_name",
            "role",
            "is_active",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "is_active", "created_at", "updated_at"]

    def create(self, validated_data):
        # Pas de mot de passe : l'authentification se fait via SSO MSAL.
        # En attendant l'intégration SSO, l'identifiant est dérivé de l'e-mail.
        email = validated_data.pop("email")
        sso_id = validated_data.pop("sso_id", None) or email
        return User.objects.create_user(
            email=email,
            sso_id=sso_id,
            **validated_data,
        )


class FECFileSerializer(serializers.ModelSerializer):
    """Représentation en lecture d'un fichier FEC, enrichie pour le frontend."""

    bu_id = serializers.UUIDField(
        source="siren_business_unit.business_unit_id", read_only=True
    )
    bu_name = serializers.CharField(
        source="siren_business_unit.business_unit.name", read_only=True
    )
    bu_code = serializers.CharField(
        source="siren_business_unit.business_unit.code", read_only=True
    )

    class Meta:
        model = FECFile
        fields = [
            "id",
            "siren_business_unit",
            "filename",
            "siren",
            "closing_date",
            "bu_id",
            "bu_name",
            "bu_code",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields


class FECFileUploadSerializer(serializers.Serializer):
    """Serializer d'entrée pour l'upload d'un fichier FEC."""

    file = serializers.FileField()
    siren_bu_id = serializers.PrimaryKeyRelatedField(
        queryset=SirenBusinessUnit.objects.select_related("siren", "business_unit"),
    )
    closing_date = serializers.DateField()
    # Confirme le remplacement d'un fichier existant pour la même combinaison
    # (SIREN + BU + année de clôture).
    replace = serializers.BooleanField(required=False, default=False)
