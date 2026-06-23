/** Vérifie qu'une URL Azure Blob contient un SAS temporaire en lecture seule. */
export function isBlobSasDownloadUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    if (!parsed.hostname.includes('.blob.core.windows.net')) {
      return false;
    }
    return parsed.searchParams.has('sig') && parsed.searchParams.get('sp') === 'r';
  } catch {
    return false;
  }
}

/** Déclenche le téléchargement local via le lien SAS (sans ouvrir de nouvel onglet). */
export function triggerBlobSasDownload(sasUrl: string, filename: string): void {
  if (!isBlobSasDownloadUrl(sasUrl)) {
    throw new Error('URL de téléchargement invalide : un lien SAS temporaire est requis.');
  }

  const link = document.createElement('a');
  link.href = sasUrl;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  link.remove();
}
