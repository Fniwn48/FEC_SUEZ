"""URLs de téléchargement sécurisées pour les fichiers FEC (Azure Blob SAS)."""

from datetime import datetime, timedelta, timezone
from urllib.parse import parse_qs, urlparse

from azure.storage.blob import BlobSasPermissions, generate_blob_sas
from django.conf import settings
from django.core.files.storage import default_storage


def is_sas_download_url(url: str) -> bool:
    """Vérifie qu'une URL Azure contient un token SAS en lecture seule."""
    if not url:
        return False
    try:
        parsed = urlparse(url)
        if ".blob.core.windows.net" not in parsed.netloc:
            return False
        params = parse_qs(parsed.query)
        return "sig" in params and params.get("sp", [""])[0] == "r"
    except (ValueError, TypeError):
        return False


def generate_fec_download_url(blob_path: str, filename: str) -> str:
    """
    Génère une URL SAS temporaire limitée au blob demandé.

    - expiration configurable (défaut 5 minutes)
    - permission READ uniquement (pas de write / delete / list)
    """
    storage = default_storage
    account_name = getattr(storage, "account_name", None) or settings.AZURE_ACCOUNT_NAME
    account_key = getattr(storage, "account_key", None) or settings.AZURE_ACCOUNT_KEY
    container = getattr(storage, "azure_container", None) or settings.AZURE_CONTAINER

    if not account_name or not account_key:
        raise ValueError("Configuration Azure incomplète pour générer un lien SAS.")

    blob_name = storage._get_valid_path(blob_path)
    expiry_seconds = getattr(settings, "FEC_DOWNLOAD_SAS_EXPIRY_SECONDS", 300)
    expiry = datetime.now(timezone.utc) + timedelta(seconds=expiry_seconds)

    sas_token = generate_blob_sas(
        account_name=account_name,
        container_name=container,
        blob_name=blob_name,
        account_key=account_key,
        permission=BlobSasPermissions(read=True),
        expiry=expiry,
        content_disposition=f'attachment; filename="{filename}"',
    )

    blob_url = storage.client.get_blob_client(blob_name).url
    sas_url = f"{blob_url}?{sas_token}"

    if not is_sas_download_url(sas_url):
        raise ValueError("Le lien SAS généré est invalide.")

    return sas_url
