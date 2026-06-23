from django.contrib.auth.base_user import BaseUserManager


class UserManager(BaseUserManager):
    """Manager pour le modèle User personnalisé.

    L'authentification se fait via SSO MSAL : il n'y a donc pas de mot de
    passe Django utilisable. Les méthodes de création acceptent toutefois un
    mot de passe optionnel (utile pour les superusers créés en local).
    """

    use_in_migrations = True

    def _create_user(self, email, sso_id, password=None, **extra_fields):
        if not email:
            raise ValueError("L'adresse email est obligatoire.")
        if not sso_id:
            raise ValueError("Le sso_id est obligatoire.")
        email = self.normalize_email(email)
        user = self.model(email=email, sso_id=sso_id, **extra_fields)
        if password:
            user.set_password(password)
        else:
            user.set_unusable_password()
        user.save(using=self._db)
        return user

    def create_user(self, email, sso_id, password=None, **extra_fields):
        extra_fields.setdefault("role", "user")
        extra_fields.setdefault("is_staff", False)
        extra_fields.setdefault("is_superuser", False)
        return self._create_user(email, sso_id, password, **extra_fields)

    def create_superuser(self, email, sso_id, password=None, **extra_fields):
        extra_fields.setdefault("role", "admin")
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)

        if extra_fields.get("is_staff") is not True:
            raise ValueError("Un superuser doit avoir is_staff=True.")
        if extra_fields.get("is_superuser") is not True:
            raise ValueError("Un superuser doit avoir is_superuser=True.")

        return self._create_user(email, sso_id, password, **extra_fields)
