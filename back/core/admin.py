"""Configuration de l'interface d'administration Django."""

from django.contrib import admin

from .models import (
    BusinessUnit,
    FECFile,
    Siren,
    SirenBusinessUnit,
    User,
)


@admin.register(BusinessUnit)
class BusinessUnitAdmin(admin.ModelAdmin):
    list_display = ("name", "code", "created_at", "updated_at")
    search_fields = ("code", "name")
    list_filter = ("created_at",)
    ordering = ("name",)
    # Le code est généré automatiquement à partir du nom.
    readonly_fields = ("id", "code", "created_at", "updated_at")


@admin.register(Siren)
class SirenAdmin(admin.ModelAdmin):
    list_display = ("siren", "created_at", "updated_at")
    search_fields = ("siren",)
    list_filter = ("created_at",)
    ordering = ("siren",)
    readonly_fields = ("id", "created_at", "updated_at")


@admin.register(SirenBusinessUnit)
class SirenBusinessUnitAdmin(admin.ModelAdmin):
    list_display = (
        "siren",
        "business_unit",
        "created_at",
    )
    list_filter = ("business_unit", "created_at")
    search_fields = (
        "siren__siren",
        "business_unit__code",
        "business_unit__name",
    )
    autocomplete_fields = ("siren", "business_unit")
    ordering = ("siren", "business_unit")
    readonly_fields = ("id", "created_at", "updated_at")


@admin.register(FECFile)
class FECFileAdmin(admin.ModelAdmin):
    list_display = (
        "filename",
        "siren",
        "closing_date",
        "siren_business_unit",
        "blob_path",
        "created_at",
    )
    list_filter = ("closing_date", "created_at")
    search_fields = (
        "filename",
        "siren",
        "blob_path",
        "siren_business_unit__siren__siren",
        "siren_business_unit__business_unit__code",
    )
    autocomplete_fields = ("siren_business_unit",)
    ordering = ("-created_at",)
    # filename et siren sont générés automatiquement ; closing_date est saisie.
    readonly_fields = (
        "id",
        "siren",
        "filename",
        "file_extension",
        "created_at",
        "updated_at",
    )


@admin.register(User)
class UserAdmin(admin.ModelAdmin):
    # Authentification via SSO MSAL : pas de mot de passe Django géré ici.
    ordering = ("email",)
    list_display = (
        "email",
        "sso_id",
        "first_name",
        "last_name",
        "role",
        "is_active",
        "is_staff",
    )
    list_filter = ("role", "is_active", "is_staff", "is_superuser")
    search_fields = ("email", "sso_id", "first_name", "last_name")
    exclude = ("password",)
    readonly_fields = ("id", "last_login", "created_at", "updated_at")
    filter_horizontal = ("groups", "user_permissions")

    fieldsets = (
        (None, {"fields": ("id", "sso_id", "email")}),
        ("Informations personnelles", {"fields": ("first_name", "last_name")}),
        (
            "Permissions",
            {
                "fields": (
                    "role",
                    "is_active",
                    "is_staff",
                    "is_superuser",
                    "groups",
                    "user_permissions",
                )
            },
        ),
        ("Dates", {"fields": ("last_login", "created_at", "updated_at")}),
    )
