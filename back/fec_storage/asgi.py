"""ASGI config for fec_storage project."""

import os

from django.core.asgi import get_asgi_application

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "fec_storage.settings")

application = get_asgi_application()
