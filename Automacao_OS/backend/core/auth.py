from __future__ import annotations

from datetime import datetime, timedelta, timezone
from pathlib import Path
import base64
import copy
import hashlib
import hmac
import json
import os
import secrets
from threading import RLock
from typing import Any

BASE_DIR = Path(__file__).resolve().parents[1]
DATA_DIR = BASE_DIR / "data"
USERS_FILE = DATA_DIR / "users.json"
SESSIONS_FILE = DATA_DIR / "sessions.json"
PBKDF2_ITERATIONS = 200_000
SESSION_TTL_DAYS = 7
AUTH_STATE_LOCK = RLock()


def _load_json(path: Path, default: Any) -> Any:
    with AUTH_STATE_LOCK:
        if not path.exists():
            return copy.deepcopy(default)

        try:
            with open(path, "r", encoding="utf-8") as f:
                content = f.read().strip()
                if not content:
                    return copy.deepcopy(default)
                return json.loads(content)
        except (OSError, json.JSONDecodeError):
            return copy.deepcopy(default)


def _save_json(path: Path, data: Any) -> None:
    with AUTH_STATE_LOCK:
        path.parent.mkdir(parents=True, exist_ok=True)
        temp_path = path.with_name(f"{path.name}.tmp")
        with open(temp_path, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, indent=2)
            f.flush()
            os.fsync(f.fileno())
        os.replace(temp_path, path)


def _now_utc() -> datetime:
    return datetime.now(timezone.utc)


def _normalize_email(email: str) -> str:
    return email.strip().lower()


def _public_user(user: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": user["id"],
        "name": user["name"],
        "email": user["email"],
        "created_at": user["created_at"],
    }


def _hash_password(password: str, salt: bytes | None = None) -> tuple[str, str]:
    salt = salt or secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt,
        PBKDF2_ITERATIONS,
    )
    salt_b64 = base64.b64encode(salt).decode("ascii")
    digest_b64 = base64.b64encode(digest).decode("ascii")
    return salt_b64, digest_b64


def _verify_password(password: str, salt_b64: str, digest_b64: str) -> bool:
    salt = base64.b64decode(salt_b64.encode("ascii"))
    _, computed_digest_b64 = _hash_password(password, salt=salt)
    return hmac.compare_digest(computed_digest_b64, digest_b64)


def _load_users() -> list[dict[str, Any]]:
    data = _load_json(USERS_FILE, {"users": []})
    return data.get("users", []) if isinstance(data, dict) else []


def _save_users(users: list[dict[str, Any]]) -> None:
    _save_json(USERS_FILE, {"users": users})


def _load_sessions() -> dict[str, dict[str, Any]]:
    data = _load_json(SESSIONS_FILE, {"sessions": {}})
    return data.get("sessions", {}) if isinstance(data, dict) else {}


def _save_sessions(sessions: dict[str, dict[str, Any]]) -> None:
    _save_json(SESSIONS_FILE, {"sessions": sessions})


def _prune_expired_sessions(sessions: dict[str, dict[str, Any]]) -> dict[str, dict[str, Any]]:
    now = _now_utc()
    valid: dict[str, dict[str, Any]] = {}
    for token, session in sessions.items():
        try:
            expires_at = datetime.fromisoformat(session["expires_at"])
        except (KeyError, ValueError, TypeError):
            continue
        if expires_at > now:
            valid[token] = session
    return valid


def register_user(name: str, email: str, password: str) -> dict[str, Any]:
    with AUTH_STATE_LOCK:
        name = name.strip()
        email = _normalize_email(email)
        password = password.strip()

        if len(name) < 3:
            raise ValueError("Nome deve ter ao menos 3 caracteres.")
        if "@" not in email or len(email) < 5:
            raise ValueError("Email invalido.")
        if len(password) < 6:
            raise ValueError("Senha deve ter ao menos 6 caracteres.")

        users = _load_users()
        if any(user["email"] == email for user in users):
            raise ValueError("Ja existe um usuario com esse email.")

        salt_b64, digest_b64 = _hash_password(password)
        user = {
            "id": secrets.token_hex(8),
            "name": name,
            "email": email,
            "password_salt": salt_b64,
            "password_hash": digest_b64,
            "created_at": _now_utc().isoformat(),
        }
        users.append(user)
        _save_users(users)
        return _public_user(user)


def authenticate_user(email: str, password: str) -> dict[str, Any] | None:
    email = _normalize_email(email)
    users = _load_users()
    user = next((item for item in users if item["email"] == email), None)
    if not user:
        return None

    if not _verify_password(password, user["password_salt"], user["password_hash"]):
        return None

    return _public_user(user)


def create_session(user: dict[str, Any]) -> str:
    with AUTH_STATE_LOCK:
        sessions = _prune_expired_sessions(_load_sessions())
        token = secrets.token_urlsafe(32)
        sessions[token] = {
            "user_id": user["id"],
            "expires_at": (_now_utc() + timedelta(days=SESSION_TTL_DAYS)).isoformat(),
        }
        _save_sessions(sessions)
        return token


def get_user_by_id(user_id: str) -> dict[str, Any] | None:
    users = _load_users()
    user = next((item for item in users if item["id"] == user_id), None)
    return _public_user(user) if user else None


def get_session_user(token: str) -> dict[str, Any] | None:
    with AUTH_STATE_LOCK:
        sessions_raw = _load_sessions()
        sessions = _prune_expired_sessions(sessions_raw)
        session = sessions.get(token)

        if sessions != sessions_raw:
            _save_sessions(sessions)

        if not session:
            return None

        return get_user_by_id(session["user_id"])


def revoke_session(token: str) -> None:
    with AUTH_STATE_LOCK:
        sessions = _load_sessions()
        if token in sessions:
            sessions.pop(token, None)
            _save_sessions(sessions)
