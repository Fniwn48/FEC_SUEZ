"""Modèles de données pour le stockage des fichiers FEC.

Règles métier :

* ``Siren``              : identifiant société (numéro SIREN à 9 chiffres) uniquement.
* ``BusinessUnit``      : un nom saisi par l'utilisateur + un code généré
                          automatiquement à partir des initiales du nom.
* ``SirenBusinessUnit`` : liaison SIREN ↔ BU, unique sur (siren, business_unit).
                          Lors de la suppression d'une liaison, les fichiers FEC
                          associés sont supprimés ; si le SIREN ou la BU n'a plus
                          aucune autre liaison, l'entité orpheline est supprimée.
* ``FECFile``           : fichier lié à une liaison ``SirenBusinessUnit``. Le nom
                          métier est généré au format ``{SIREN}FEC{AAAAMMJJ}`` ;
                          l'extension originale du fichier uploadé est conservée
                          côté serveur pour le stockage et le téléchargement.
"""

import re
import unicodedata
import uuid
from pathlib import PurePath

from django.contrib.auth.models import AbstractBaseUser, PermissionsMixin
from django.core.validators import RegexValidator
from django.db import models

from .managers import UserManager

# Validateur d'un numéro SIREN : exactement 9 chiffres.
siren_validator = RegexValidator(
    regex=r"^\d{9}$",
    message="Le numéro SIREN doit comporter exactement 9 chiffres.",
)


def generate_bu_code(name: str) -> str:
    """Génère un code à partir des initiales du nom d'une Business Unit.

    Exemples : "Intelligence Artificielle" → "IA", "Ressources Humaines" → "RH".
    Les accents sont retirés et la casse normalisée en majuscules.
    """
    words = [w for w in re.split(r"[\s\-_]+", (name or "").strip()) if w]
    initials = []
    for word in words:
        normalized = unicodedata.normalize("NFD", word)
        for char in normalized:
            if char.isalnum():
                initials.append(char.upper())
                break
    return "".join(initials)


class TimeStampedModel(models.Model):
    """Modèle abstrait fournissant un UUID en clé primaire et des timestamps."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    created_at = models.DateTimeField("créé le", auto_now_add=True)
    updated_at = models.DateTimeField("mis à jour le", auto_now=True)

    class Meta:
        abstract = True


class Siren(TimeStampedModel):
    """Un numéro SIREN (9 chiffres) identifiant une société."""

    siren = models.CharField(
        "SIREN",
        max_length=9,
        unique=True,
        validators=[siren_validator],
    )

    class Meta:
        verbose_name = "SIREN"
        verbose_name_plural = "SIREN"
        ordering = ["siren"]

    def __str__(self):
        return self.siren


class BusinessUnit(TimeStampedModel):
    """Une unité opérationnelle : nom saisi + code généré automatiquement."""

    name = models.CharField("nom", max_length=255)
    code = models.CharField(
        "code",
        max_length=50,
        unique=True,
        editable=False,
        help_text="Généré automatiquement à partir des initiales du nom.",
    )

    class Meta:
        verbose_name = "Business Unit"
        verbose_name_plural = "Business Units"
        ordering = ["name"]

    def __str__(self):
        return f"{self.code} – {self.name}"

    def save(self, *args, **kwargs):
        # Le code est toujours dérivé du nom ; en cas de collision on suffixe
        # par un compteur afin de garantir l'unicité.
        base_code = generate_bu_code(self.name) or "BU"
        code = base_code
        counter = 1
        while (
            BusinessUnit.objects.exclude(pk=self.pk).filter(code=code).exists()
        ):
            counter += 1
            code = f"{base_code}{counter}"
        self.code = code
        super().save(*args, **kwargs)


class SirenBusinessUnit(TimeStampedModel):
    """Liaison entre un SIREN et une Business Unit.

    Un SIREN peut avoir plusieurs Business Units ; une Business Unit ne peut
    être associée qu'une seule fois à un même SIREN (unicité sur la
    combinaison).
    """

    siren = models.ForeignKey(
        Siren,
        on_delete=models.CASCADE,
        related_name="business_units",
        verbose_name="SIREN",
    )
    business_unit = models.ForeignKey(
        BusinessUnit,
        on_delete=models.CASCADE,
        related_name="sirens",
        verbose_name="Business Unit",
    )

    class Meta:
        verbose_name = "Liaison SIREN / Business Unit"
        verbose_name_plural = "Liaisons SIREN / Business Unit"
        constraints = [
            models.UniqueConstraint(
                fields=["siren", "business_unit"],
                name="unique_siren_business_unit",
            )
        ]
        ordering = ["siren", "business_unit"]

    def __str__(self):
        return f"{self.siren} / {self.business_unit}"


class User(AbstractBaseUser, PermissionsMixin):
    """Utilisateur de l'application, authentifié via SSO MSAL (Azure AD).

    Comme l'authentification est déléguée au SSO, ce modèle hérite de
    ``AbstractBaseUser`` et n'utilise pas de mot de passe Django.
    """

    class Role(models.TextChoices):
        ADMIN = "admin", "Administrateur"
        USER = "user", "Utilisateur"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    sso_id = models.CharField(
        "identifiant SSO (MSAL / Azure AD)",
        max_length=255,
        unique=True,
    )
    email = models.EmailField("adresse email", unique=True)
    first_name = models.CharField("prénom", max_length=150, blank=True)
    last_name = models.CharField("nom", max_length=150, blank=True)
    role = models.CharField(
        "rôle",
        max_length=10,
        choices=Role.choices,
        default=Role.USER,
    )

    is_active = models.BooleanField("actif", default=True)
    is_staff = models.BooleanField("membre du staff", default=False)

    created_at = models.DateTimeField("créé le", auto_now_add=True)
    updated_at = models.DateTimeField("mis à jour le", auto_now=True)

    objects = UserManager()

    USERNAME_FIELD = "sso_id"
    REQUIRED_FIELDS = ["email"]

    class Meta:
        verbose_name = "Utilisateur"
        verbose_name_plural = "Utilisateurs"
        ordering = ["email"]

    def __str__(self):
        return self.email or self.sso_id

    @property
    def is_admin(self) -> bool:
        return self.role == self.Role.ADMIN

    def get_full_name(self) -> str:
        full_name = f"{self.first_name} {self.last_name}".strip()
        return full_name or self.email

    def get_short_name(self) -> str:
        return self.first_name or self.email


class FECFile(TimeStampedModel):
    """Fichier FEC importé et stocké dans Azure Blob Storage.

    Le ``filename`` (sans extension) est généré au format ``{SIREN}FEC{AAAAMMJJ}``.
    L'extension originale du fichier uploadé (``.pdf``, ``.png``, etc.) est
    conservée dans ``file_extension`` et ajoutée uniquement pour le stockage
    Azure et le téléchargement.

    Une seule version de fichier doit exister par combinaison
    (SIREN + Business Unit + année de clôture).
    """

    siren_business_unit = models.ForeignKey(
        SirenBusinessUnit,
        on_delete=models.PROTECT,
        related_name="fec_files",
        verbose_name="Liaison SIREN / Business Unit",
    )
    blob_path = models.CharField(
        "chemin du blob (Azure)",
        max_length=1024,
    )
    closing_date = models.DateField("date de clôture")

    # Nom métier sans extension — affiché dans l'API et le frontend.
    filename = models.CharField(
        "nom du fichier FEC",
        max_length=32,
        editable=False,
        help_text="Généré au format {SIREN}FEC{AAAAMMJJ} (sans extension).",
    )
    # Extension originale du fichier uploadé (ex. « .pdf »), stockage/download uniquement.
    file_extension = models.CharField(
        "extension du fichier",
        max_length=20,
        editable=False,
        blank=True,
        default="",
        help_text="Extension originale incluant le point (ex. « .pdf »).",
    )
    siren = models.CharField(
        "SIREN",
        max_length=9,
        validators=[siren_validator],
        editable=False,
    )

    class Meta:
        verbose_name = "Fichier FEC"
        verbose_name_plural = "Fichiers FEC"
        ordering = ["-created_at"]

    def __str__(self):
        return self.filename

    @staticmethod
    def build_filename(siren: str, closing_date) -> str:
        """Construit le nom métier normalisé ``{SIREN}FEC{AAAAMMJJ}`` (sans extension)."""
        return f"{siren}FEC{closing_date.strftime('%Y%m%d')}"

    @staticmethod
    def extract_extension(original_name: str) -> str:
        """Extrait l'extension du nom de fichier original (avec le point, en minuscules)."""
        ext = PurePath(original_name or "").suffix.lower()
        return ext if re.match(r"^\.[a-z0-9]{1,15}$", ext) else ""

    @property
    def storage_filename(self) -> str:
        """Nom complet utilisé pour le stockage et le téléchargement."""
        return f"{self.filename}{self.file_extension}"

    def save(self, *args, **kwargs):
        # Le SIREN provient de la relation (donnée explicite) et le nom de
        # fichier est généré par le système : aucune extraction depuis le nom
        # du fichier importé.
        self.siren = self.siren_business_unit.siren.siren
        self.filename = self.build_filename(self.siren, self.closing_date)
        super().save(*args, **kwargs)
