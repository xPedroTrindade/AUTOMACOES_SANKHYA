from __future__ import annotations

from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
import os
from typing import Any

from supabase import Client, create_client
from supabase.lib.client_options import ClientOptions

BASE_DIR = Path(__file__).resolve().parents[1]
PROJECT_DIR = BASE_DIR.parent
ENV_CANDIDATES = (
    PROJECT_DIR / ".env",
    BASE_DIR / ".env",
)


class AuthConfigurationError(RuntimeError):
    """Raised when Supabase is not configured."""


class AuthOperationError(RuntimeError):
    def __init__(self, message: str, status_code: int = 400):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


@dataclass(frozen=True)
class SupabaseSettings:
    url: str
    key: str
    email_redirect_to: str | None = None


def _load_env_file(path: Path) -> None:
    if not path.exists():
        return

    for raw_line in path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#"):
            continue

        if line.startswith("export "):
            line = line[7:].strip()

        key, separator, value = line.partition("=")
        if not separator:
            continue

        key = key.strip()
        value = value.strip()
        if value and value[0] == value[-1] and value[0] in {"'", '"'}:
            value = value[1:-1]

        os.environ.setdefault(key, value)


def _ensure_env_loaded() -> None:
    for candidate in ENV_CANDIDATES:
        _load_env_file(candidate)


def _read_env(*names: str) -> str | None:
    for name in names:
        value = os.getenv(name)
        if value and value.strip():
            return value.strip()
    return None


@lru_cache(maxsize=1)
def get_supabase_settings() -> SupabaseSettings:
    _ensure_env_loaded()

    url = _read_env("SUPABASE_URL")
    key = _read_env("SUPABASE_ANON_KEY", "SUPABASE_KEY")
    email_redirect_to = _read_env("SUPABASE_EMAIL_REDIRECT_TO")

    if not url or not key:
        raise AuthConfigurationError(
            "Supabase nao configurado. Defina SUPABASE_URL e SUPABASE_ANON_KEY no arquivo .env."
        )

    return SupabaseSettings(
        url=url,
        key=key,
        email_redirect_to=email_redirect_to,
    )


def get_supabase_client() -> Client:
    settings = get_supabase_settings()
    return create_client(
        settings.url,
        settings.key,
        options=ClientOptions(
            auto_refresh_token=False,
            persist_session=False,
        ),
    )


def _normalize_email(email: str) -> str:
    return email.strip().lower()


def _fallback_name(email: str | None) -> str:
    if not email:
        return "Usuario"
    return email.split("@", 1)[0].replace(".", " ").replace("_", " ").strip().title() or email


def _extract_error_message(error: Any) -> str:
    if error is None:
        return ""

    for attr in ("message", "details", "detail"):
        value = getattr(error, attr, None)
        if isinstance(value, str) and value.strip():
            return value.strip()

    text = str(error).strip()
    return text


def _normalize_auth_error(error: Any, default_message: str, status_code: int = 400) -> AuthOperationError:
    message = _extract_error_message(error)
    normalized = message.lower()

    if "invalid login credentials" in normalized:
        return AuthOperationError("Email ou senha invalidos.", status_code=401)
    if "email not confirmed" in normalized:
        return AuthOperationError("Confirme seu email antes de entrar.", status_code=401)
    if "user already registered" in normalized:
        return AuthOperationError("Ja existe um usuario com esse email.", status_code=400)
    if "signup is disabled" in normalized:
        return AuthOperationError("Cadastro desabilitado no Supabase.", status_code=400)
    if "rate limit" in normalized:
        return AuthOperationError("Muitas tentativas. Aguarde alguns instantes e tente novamente.", status_code=429)

    return AuthOperationError(message or default_message, status_code=status_code)


def _public_user(user: Any) -> dict[str, Any]:
    metadata = getattr(user, "user_metadata", None) or {}
    if not isinstance(metadata, dict):
        metadata = {}

    email = getattr(user, "email", None)
    return {
        "id": str(getattr(user, "id", "")),
        "name": metadata.get("name") or metadata.get("full_name") or _fallback_name(email),
        "email": email,
        "created_at": getattr(user, "created_at", None),
    }


def _response_error(response: Any) -> Any:
    return getattr(response, "error", None)


def _build_auth_payload(response: Any, fallback_message: str) -> dict[str, Any]:
    error = _response_error(response)
    if error:
        raise _normalize_auth_error(error, fallback_message)

    user = getattr(response, "user", None)
    session = getattr(response, "session", None)
    if not user or not session:
        raise AuthOperationError(fallback_message, status_code=401)

    return {
        "status": "ok",
        "token": getattr(session, "access_token", None),
        "refresh_token": getattr(session, "refresh_token", None),
        "expires_at": getattr(session, "expires_at", None),
        "user": _public_user(user),
    }


def register_user(name: str, email: str, password: str) -> dict[str, Any]:
    name = name.strip()
    email = _normalize_email(email)
    password = password.strip()

    if len(name) < 3:
        raise AuthOperationError("Nome deve ter ao menos 3 caracteres.")
    if "@" not in email or len(email) < 5:
        raise AuthOperationError("Email invalido.")
    if len(password) < 6:
        raise AuthOperationError("Senha deve ter ao menos 6 caracteres.")

    settings = get_supabase_settings()
    client = get_supabase_client()

    options: dict[str, Any] = {"data": {"name": name}}
    if settings.email_redirect_to:
        options["email_redirect_to"] = settings.email_redirect_to

    try:
        response = client.auth.sign_up(
            {
                "email": email,
                "password": password,
                "options": options,
            }
        )
    except AuthConfigurationError:
        raise
    except Exception as exc:  # pragma: no cover - depends on external SDK/runtime
        raise _normalize_auth_error(exc, "Nao foi possivel criar o usuario.") from exc

    error = _response_error(response)
    if error:
        raise _normalize_auth_error(error, "Nao foi possivel criar o usuario.")

    user = getattr(response, "user", None)
    session = getattr(response, "session", None)
    if not user:
        raise AuthOperationError("Nao foi possivel criar o usuario.", status_code=400)

    if session:
        return {
            "status": "ok",
            "token": getattr(session, "access_token", None),
            "refresh_token": getattr(session, "refresh_token", None),
            "expires_at": getattr(session, "expires_at", None),
            "user": _public_user(user),
        }

    return {
        "status": "pending_confirmation",
        "message": "Cadastro criado. Confirme o email enviado pelo Supabase antes de entrar.",
        "user": _public_user(user),
    }


def authenticate_user(email: str, password: str) -> dict[str, Any]:
    email = _normalize_email(email)

    try:
        response = get_supabase_client().auth.sign_in_with_password(
            {
                "email": email,
                "password": password,
            }
        )
    except AuthConfigurationError:
        raise
    except Exception as exc:  # pragma: no cover - depends on external SDK/runtime
        raise _normalize_auth_error(exc, "Nao foi possivel autenticar o usuario.", status_code=401) from exc

    return _build_auth_payload(response, "Email ou senha invalidos.")


def get_session_user(token: str) -> dict[str, Any] | None:
    if not token:
        return None

    try:
        response = get_supabase_client().auth.get_user(token)
    except AuthConfigurationError:
        raise
    except Exception:
        return None

    user = getattr(response, "user", None)
    if not user:
        return None

    return _public_user(user)


def refresh_user_session(refresh_token: str) -> dict[str, Any]:
    refresh_token = (refresh_token or "").strip()
    if not refresh_token:
        raise AuthOperationError("Refresh token ausente.", status_code=401)

    try:
        response = get_supabase_client().auth.refresh_session(refresh_token)
    except AuthConfigurationError:
        raise
    except Exception as exc:  # pragma: no cover - depends on external SDK/runtime
        raise _normalize_auth_error(exc, "Nao foi possivel renovar a sessao.", status_code=401) from exc

    return _build_auth_payload(response, "Nao foi possivel renovar a sessao.")


def revoke_session(access_token: str | None, refresh_token: str | None = None) -> None:
    access_token = (access_token or "").strip()
    refresh_token = (refresh_token or "").strip()

    if not access_token or not refresh_token:
        return

    try:
        client = get_supabase_client()
        client.auth.set_session(access_token, refresh_token)
        client.auth.sign_out()
    except Exception:
        return
