# fec_storage

Projet Django 5 pour le stockage de fichiers FEC (Fichiers d'Écritures
Comptables) dans **Azure Blob Storage**.

## Contexte métier

Le nom de fichier FEC est généré par le système au format `{SIREN}FEC{AAAAMMJJ}` :

- `SIREN` : numéro SIREN à 9 chiffres, issu de la liaison `SirenBusinessUnit`
- `AAAAMMJJ` : date de clôture saisie manuellement par l'admin lors de l'import

Le fichier importé peut porter un nom libre : aucune logique métier n'est
extraite du nom de fichier ; toutes les données (SIREN, BU, date de clôture)
sont fournies ou générées explicitement par l'application.

## Modèles (`core`)

| Modèle | Description |
| --- | --- |
| `Siren` | Numéro SIREN à 9 chiffres (identifiant société uniquement). |
| `BusinessUnit` | Unité opérationnelle : `name` saisi + `code` généré automatiquement à partir des initiales du nom (ex. « Intelligence Artificielle » → `IA`). |
| `SirenBusinessUnit` | Liaison SIREN ↔ BU, unique sur `(siren, business_unit)`. |
| `User` | Utilisateur (`AbstractBaseUser`) authentifié via SSO MSAL (`sso_id` unique, `role` = `admin`/`user`, `created_at`). |
| `FECFile` | Fichier lié à un `SirenBusinessUnit` (`blob_path`, `closing_date` saisie). Le `filename` et le `siren` sont générés automatiquement. |

Toutes les clés primaires sont des **UUID**.

### Règle d'unicité des fichiers FEC

Une seule version de fichier est autorisée par combinaison
`(SIREN + Business Unit + année de clôture)`. À l'import, si un fichier existe
déjà pour cette combinaison, l'API renvoie `409` avec `confirmation_required` ;
l'admin doit confirmer (`replace=true`) pour remplacer l'ancien fichier, sinon
l'opération est annulée.

## Installation

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate        # Windows
# source .venv/bin/activate   # Linux / macOS
pip install -r requirements.txt
cp .env.example .env          # puis renseigner les variables Azure
```

## Base de données

- **Local** : SQLite (par défaut, aucune configuration requise).
- **Production** : PostgreSQL, activé automatiquement dès que `POSTGRES_DB` (et
  les variables associées) sont définies dans l'environnement.

## Commandes

```bash
python manage.py migrate
python manage.py createsuperuser   # demande sso_id puis email
python manage.py runserver
```

L'interface d'administration est disponible sur `/admin/`.

## Format du nom de fichier FEC

`FECFile.build_filename(siren, closing_date)` construit le nom normalisé
`{SIREN}FEC{AAAAMMJJ}`. Lors de la sauvegarde, le `siren` est dérivé de la
liaison `SirenBusinessUnit` et le `filename` est généré automatiquement à
partir du SIREN et de la `closing_date`.
