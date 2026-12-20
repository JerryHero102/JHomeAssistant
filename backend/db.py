#!/usr/bin/env python3
"""
SQLite Database, Authentication & RBAC Permissions for Jerry's Home.
- Enforces strictly 1 admin account at the SQL schema level.
- Supports admin/member roles and per-member relay visibility/control permissions.
- No self-registration API; accounts are managed via SQL or admin SQL commands.
"""

import hashlib
import hmac
import os
import secrets
import sqlite3
from typing import Any, Dict, List, Optional

try:
    import bcrypt
except ImportError:
    bcrypt = None

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DB_PATH = os.path.join(BASE_DIR, "backend", "jerry_home.db")

DEVICE_CATALOG: List[Dict[str, str]] = [
    {"key": "living_room", "default_label": "Đèn ngoài", "description": "Relay khu vực ngoài nhà (ESP32-C3 + TTP223)"},
    {"key": "relay1", "default_label": "Đèn phòng ngủ", "description": "Phòng Ngủ • Relay 1 (GPIO 2)"},
    {"key": "relay2", "default_label": "Quạt Phòng", "description": "Phòng Ngủ • Relay 2 (GPIO 1)"},
    {"key": "auto_fan", "default_label": "Quạt Tự Động", "description": "Phòng Ngủ • Tự động theo nhiệt độ"},
    {"key": "dht11", "default_label": "Cảm Biến Môi Trường", "description": "Phòng Ngủ • Nhiệt độ & Độ ẩm DHT11"},
]
CONTROLLABLE_DEVICES = {"living_room", "relay1", "relay2", "auto_fan"}
ALL_DEVICE_KEYS = {d["key"] for d in DEVICE_CATALOG}


def get_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 120000)
    return f"pbkdf2_sha256${salt}${dk.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    if not password or not stored_hash:
        return False
    if stored_hash.startswith(("$2a$", "$2b$", "$2y$")):
        if bcrypt is None:
            return False
        normalized = "$2b$" + stored_hash[4:] if stored_hash.startswith("$2y$") else stored_hash
        try:
            return bcrypt.checkpw(password.encode("utf-8"), normalized.encode("utf-8"))
        except ValueError:
            return False
    if stored_hash.startswith("pbkdf2_sha256$"):
        parts = stored_hash.split("$", 2)
        if len(parts) != 3:
            return False
        _, salt, expected_hex = parts
        dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 120000)
        return hmac.compare_digest(dk.hex(), expected_hex)
    # Allows direct SQL inserts during manual setup if plaintext was entered in SQL
    return hmac.compare_digest(password, stored_hash)


def init_db(master_password: str):
    with get_connection() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT NOT NULL UNIQUE COLLATE NOCASE,
                password_hash TEXT NOT NULL,
                display_name TEXT NOT NULL,
                role TEXT NOT NULL CHECK (role IN ('admin', 'member')),
                is_active INTEGER NOT NULL DEFAULT 1,
                created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
            );

            CREATE UNIQUE INDEX IF NOT EXISTS idx_single_admin
            ON users(role) WHERE role = 'admin';

            CREATE TABLE IF NOT EXISTS member_permissions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                device_key TEXT NOT NULL CHECK (device_key IN ('living_room', 'relay1', 'relay2', 'auto_fan', 'dht11')),
                can_view INTEGER NOT NULL DEFAULT 0,
                can_control INTEGER NOT NULL DEFAULT 0,
                custom_label TEXT DEFAULT '',
                UNIQUE(user_id, device_key)
            );
            """
        )

        # Migrate existing member_permissions if CHECK constraint lacks 'living_room'
        tbl = conn.execute(
            "SELECT sql FROM sqlite_master WHERE type='table' AND name='member_permissions'"
        ).fetchone()
        if tbl and "living_room" not in (tbl["sql"] or ""):
            conn.executescript(
                """
                CREATE TABLE member_permissions_new (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    device_key TEXT NOT NULL CHECK (device_key IN ('living_room', 'relay1', 'relay2', 'auto_fan', 'dht11')),
                    can_view INTEGER NOT NULL DEFAULT 0,
                    can_control INTEGER NOT NULL DEFAULT 0,
                    custom_label TEXT DEFAULT '',
                    UNIQUE(user_id, device_key)
                );
                INSERT INTO member_permissions_new (id, user_id, device_key, can_view, can_control, custom_label)
                SELECT id, user_id, device_key, can_view, can_control, custom_label FROM member_permissions;
                DROP TABLE member_permissions;
                ALTER TABLE member_permissions_new RENAME TO member_permissions;
                """
            )

        conn.execute(
            """
            UPDATE member_permissions
            SET custom_label = 'Đèn ngoài'
            WHERE device_key = 'living_room' AND custom_label IN ('Phòng Khách', 'Đèn trong')
            """
        )
        conn.execute(
            """
            UPDATE member_permissions
            SET custom_label = 'Đèn phòng ngủ'
            WHERE device_key = 'relay1' AND custom_label = 'Đèn Chiếu Sáng'
            """
        )

        admin_row = conn.execute("SELECT id FROM users WHERE role = 'admin' LIMIT 1").fetchone()
        if not admin_row:
            conn.execute(
                """
                INSERT INTO users (username, password_hash, display_name, role, is_active)
                VALUES (?, ?, ?, 'admin', 1)
                """,
                ("admin", hash_password(master_password), "Jerry Khanh"),
            )
        conn.commit()


def authenticate_user(username: str, password: str) -> Optional[Dict[str, Any]]:
    clean_user = (username or "").strip()
    if not clean_user or not password:
        return None
    with get_connection() as conn:
        row = conn.execute(
            "SELECT id, username, password_hash, display_name, role, is_active FROM users WHERE username = ? LIMIT 1",
            (clean_user,),
        ).fetchone()
    if not row or not row["is_active"]:
        return None
    if not verify_password(password, row["password_hash"]):
        return None
    return {
        "id": row["id"],
        "username": row["username"],
        "display_name": row["display_name"],
        "role": row["role"],
    }


def get_user_by_id(user_id: int) -> Optional[Dict[str, Any]]:
    with get_connection() as conn:
        row = conn.execute(
            "SELECT id, username, display_name, role, is_active FROM users WHERE id = ? LIMIT 1",
            (user_id,),
        ).fetchone()
    if not row or not row["is_active"]:
        return None
    return {
        "id": row["id"],
        "username": row["username"],
        "display_name": row["display_name"],
        "role": row["role"],
    }


def get_user_permissions(user_id: int, role: str) -> Dict[str, Dict[str, Any]]:
    perms: Dict[str, Dict[str, Any]] = {}
    if role == "admin":
        for dev in DEVICE_CATALOG:
            perms[dev["key"]] = {
                "can_view": True,
                "can_control": dev["key"] in CONTROLLABLE_DEVICES,
                "label": dev["default_label"],
            }
        return perms

    for dev in DEVICE_CATALOG:
        perms[dev["key"]] = {
            "can_view": False,
            "can_control": False,
            "label": dev["default_label"],
        }

    with get_connection() as conn:
        rows = conn.execute(
            "SELECT device_key, can_view, can_control, custom_label FROM member_permissions WHERE user_id = ?",
            (user_id,),
        ).fetchall()

    for r in rows:
        key = r["device_key"]
        if key in perms:
            custom = (r["custom_label"] or "").strip()
            can_view = bool(r["can_view"])
            can_control = bool(r["can_control"]) and can_view and (key in CONTROLLABLE_DEVICES)
            perms[key] = {
                "can_view": can_view,
                "can_control": can_control,
                "label": custom if custom else perms[key]["label"],
            }
    return perms


def list_members_with_permissions() -> List[Dict[str, Any]]:
    with get_connection() as conn:
        users = conn.execute(
            """
            SELECT id, username, display_name, role, is_active, created_at
            FROM users
            WHERE role = 'member'
            ORDER BY id ASC
            """
        ).fetchall()

    result: List[Dict[str, Any]] = []
    for u in users:
        result.append({
            "id": u["id"],
            "username": u["username"],
            "display_name": u["display_name"],
            "role": u["role"],
            "is_active": bool(u["is_active"]),
            "created_at": u["created_at"],
            "permissions": get_user_permissions(u["id"], "member"),
        })
    return result


def update_member_permissions(user_id: int, payload: Dict[str, Dict[str, Any]]) -> Dict[str, Dict[str, Any]]:
    user = get_user_by_id(user_id)
    if not user or user["role"] != "member":
        raise ValueError("Thành viên không tồn tại hoặc không phải role member")

    with get_connection() as conn:
        for dev in DEVICE_CATALOG:
            key = dev["key"]
            cfg = payload.get(key, {})
            can_view = 1 if cfg.get("can_view") else 0
            can_control = 1 if (cfg.get("can_control") and can_view and key in CONTROLLABLE_DEVICES) else 0
            custom_label = str(cfg.get("label") or "").strip()[:60]
            conn.execute(
                """
                INSERT INTO member_permissions (user_id, device_key, can_view, can_control, custom_label)
                VALUES (?, ?, ?, ?, ?)
                ON CONFLICT(user_id, device_key) DO UPDATE SET
                    can_view = excluded.can_view,
                    can_control = excluded.can_control,
                    custom_label = excluded.custom_label
                """,
                (user_id, key, can_view, can_control, custom_label),
            )
        conn.commit()
    return get_user_permissions(user_id, "member")
