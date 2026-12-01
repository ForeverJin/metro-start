"""Persistence backends for Metro Start.

Two interchangeable stores are provided:

* :class:`SQLiteStore` - the default, uses the standard library only.
* :class:`MySQLStore` - talks to a MySQL/MariaDB server through ``pymysql``.

Both keep a single JSON document plus a monotonically growing ``revision``
used for optimistic concurrency control between browser tabs and devices.
"""

from __future__ import annotations

import json
import os
import sqlite3
import threading
from pathlib import Path
from typing import Any

BASE_DIR = Path(__file__).resolve().parent
DEFAULT_CONFIG_PATH = BASE_DIR / "config.json"

DEFAULT_CONFIG: dict[str, Any] = {
    "backend": "sqlite",
    "sqlite": {
        "path": "data/metro-start.db",
    },
    "mysql": {
        "host": "mysql-server",
        "port": 3306,
        "user": "root",
        "password": "",
        "database": "metro_start",
        "charset": "utf8mb4",
        "unix_socket": None,
    },
}

_ENV_MAP: dict[str, tuple[str, ...]] = {
    "METRO_START_BACKEND": ("backend",),
    "METRO_START_SQLITE_PATH": ("sqlite", "path"),
    "METRO_START_MYSQL_HOST": ("mysql", "host"),
    "METRO_START_MYSQL_PORT": ("mysql", "port"),
    "METRO_START_MYSQL_USER": ("mysql", "user"),
    "METRO_START_MYSQL_PASSWORD": ("mysql", "password"),
    "METRO_START_MYSQL_DATABASE": ("mysql", "database"),
    "METRO_START_MYSQL_SOCKET": ("mysql", "unix_socket"),
}


class StoreError(RuntimeError):
    """Raised when the configured store cannot be reached or written."""


class ConflictError(StoreError):
    """Raised when a write is based on a stale revision."""

    def __init__(self, current_revision: int, current_data: Any) -> None:
        super().__init__("state revision conflict")
        self.current_revision = current_revision
        self.current_data = current_data


def _parse_port(value: Any) -> int:
    try:
        return int(value)
    except (TypeError, ValueError):
        return 3306


def _resolve_path(raw: str) -> Path:
    path = Path(raw)
    return path if path.is_absolute() else BASE_DIR / path


def _merge(base: dict[str, Any], patch: dict[str, Any]) -> dict[str, Any]:
    for key, value in patch.items():
        if isinstance(value, dict) and isinstance(base.get(key), dict):
            _merge(base[key], value)
        else:
            base[key] = value
    return base


def load_config(path: str | os.PathLike[str] | None = None) -> dict[str, Any]:
    """Read ``config.json`` (if present) and apply ``METRO_START_*`` overrides."""

    config = json.loads(json.dumps(DEFAULT_CONFIG))
    config_path = Path(path) if path else DEFAULT_CONFIG_PATH

    if config_path.is_file():
        try:
            data = json.loads(config_path.read_text(encoding="utf-8"))
        except (OSError, ValueError) as error:
            raise StoreError(f"cannot read config file {config_path}: {error}") from error
        if not isinstance(data, dict):
            raise StoreError(f"config file {config_path} must contain a JSON object")
        _merge(config, data)

    for env_name, keys in _ENV_MAP.items():
        raw = os.environ.get(env_name)
        if raw is None or raw == "":
            continue
        target = config
        for key in keys[:-1]:
            target = target.setdefault(key, {})
        target[keys[-1]] = raw

    backend = str(config.get("backend", "sqlite")).strip().lower()
    if backend not in {"sqlite", "mysql"}:
        raise StoreError(f"unsupported backend {backend!r}, expected 'sqlite' or 'mysql'")
    config["backend"] = backend
    config["mysql"]["port"] = _parse_port(config["mysql"].get("port"))

    return config


class BaseStore:
    backend = "base"

    def describe(self) -> dict[str, Any]:
        """Non-secret information about the active store, safe to expose."""

        return {"backend": self.backend}

    def get(self) -> tuple[Any, int, str | None]:
        """Return ``(data, revision, updated_at)``; data is None when empty."""

        raise NotImplementedError

    def put(self, data: Any, base_revision: int | None) -> int:
        raise NotImplementedError

    def close(self) -> None:
        pass


class SQLiteStore(BaseStore):
    backend = "sqlite"

    def __init__(self, path: str | os.PathLike[str]) -> None:
        self.path = _resolve_path(str(path))
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self._lock = threading.Lock()
        self._init_schema()

    def describe(self) -> dict[str, Any]:
        return {"backend": self.backend, "path": str(self.path)}

    def _connect(self) -> sqlite3.Connection:
        connection = sqlite3.connect(self.path, timeout=10)
        connection.execute("PRAGMA journal_mode=WAL")
        connection.execute("PRAGMA busy_timeout=10000")
        return connection

    def _init_schema(self) -> None:
        try:
            with self._connect() as connection:
                connection.execute(
                    """
                    CREATE TABLE IF NOT EXISTS metro_start_state (
                        id INTEGER PRIMARY KEY CHECK (id = 1),
                        payload TEXT NOT NULL,
                        revision INTEGER NOT NULL,
                        updated_at TEXT NOT NULL
                    )
                    """
                )
        except sqlite3.Error as error:
            raise StoreError(f"sqlite schema init failed at {self.path}: {error}") from error

    def get(self) -> tuple[Any, int, str | None]:
        try:
            with self._connect() as connection:
                row = connection.execute(
                    "SELECT payload, revision, updated_at FROM metro_start_state WHERE id = 1"
                ).fetchone()
        except sqlite3.Error as error:
            raise StoreError(f"sqlite read failed: {error}") from error

        if row is None:
            return None, 0, None
        return json.loads(row[0]), int(row[1]), row[2]

    def put(self, data: Any, base_revision: int | None) -> int:
        payload = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
        with self._lock:
            try:
                connection = self._connect()
                try:
                    connection.execute("BEGIN IMMEDIATE")
                    row = connection.execute(
                        "SELECT payload, revision FROM metro_start_state WHERE id = 1"
                    ).fetchone()
                    current_revision = int(row[1]) if row else 0

                    if base_revision is not None and int(base_revision) != current_revision:
                        connection.rollback()
                        raise ConflictError(
                            current_revision, json.loads(row[0]) if row else None
                        )

                    revision = current_revision + 1
                    connection.execute(
                        """
                        INSERT INTO metro_start_state (id, payload, revision, updated_at)
                        VALUES (1, ?, ?, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
                        ON CONFLICT(id) DO UPDATE SET
                            payload = excluded.payload,
                            revision = excluded.revision,
                            updated_at = excluded.updated_at
                        """,
                        (payload, revision),
                    )
                    connection.commit()
                except ConflictError:
                    raise
                except sqlite3.Error:
                    connection.rollback()
                    raise
                finally:
                    connection.close()
            except ConflictError:
                raise
            except sqlite3.Error as error:
                raise StoreError(f"sqlite write failed: {error}") from error

        return revision


class MySQLStore(BaseStore):
    backend = "mysql"

    def __init__(self, options: dict[str, Any]) -> None:
        try:
            import pymysql  # noqa: PLC0415 - optional dependency
            import pymysql.cursors
        except ImportError as error:  # pragma: no cover - environment dependent
            raise StoreError(
                "the mysql backend needs pymysql: pip install -r requirements.txt"
            ) from error

        self._pymysql = pymysql
        self._cursors = pymysql.cursors
        self.host = str(options.get("host", "mysql-server"))
        self.port = _parse_port(options.get("port", 3306))
        self.user = str(options.get("user", "root"))
        self.password = str(options.get("password", ""))
        self.database = str(options.get("database", "metro_start"))
        self.charset = str(options.get("charset", "utf8mb4"))
        self.unix_socket = options.get("unix_socket") or None
        self._init_schema()

    def describe(self) -> dict[str, Any]:
        return {
            "backend": self.backend,
            "host": self.unix_socket or f"{self.host}:{self.port}",
            "database": self.database,
        }

    def _connection_options(self, with_database: bool = True) -> dict[str, Any]:
        options = {
            "user": self.user,
            "password": self.password,
            "charset": self.charset,
            "autocommit": False,
            "cursorclass": self._cursors.DictCursor,
        }
        if with_database:
            options["database"] = self.database
        if self.unix_socket:
            options["unix_socket"] = self.unix_socket
        else:
            options["host"] = self.host
            options["port"] = self.port
        return options

    def _connect(self, with_database: bool = True):
        try:
            return self._pymysql.connect(**self._connection_options(with_database))
        except self._pymysql.err.OperationalError as error:
            code = error.args[0] if error.args else None
            hints = {
                1045: "check METRO_START_MYSQL_USER and METRO_START_MYSQL_PASSWORD",
                1049: f"database {self.database!r} is missing and could not be created",
                2003: f"check that MySQL is reachable at {self.describe()['host']}",
            }
            hint = hints.get(code, "check the METRO_START_MYSQL_* settings and that the server is running")
            raise StoreError(f"mysql connection failed (code {code}): {hint}") from error
        except Exception as error:  # noqa: BLE001 - driver raises many types
            raise StoreError(f"mysql connection failed: {error}") from error

    def _init_schema(self) -> None:
        connection = self._connect(with_database=False)
        try:
            with connection.cursor() as cursor:
                cursor.execute(
                    f"CREATE DATABASE IF NOT EXISTS `{self.database}` "
                    "CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
                )
            connection.commit()
        except Exception as error:  # noqa: BLE001
            raise StoreError(
                f"cannot create mysql database {self.database!r}: {error}. "
                "Grant CREATE on *.* to the configured user or create the database manually."
            ) from error
        finally:
            connection.close()

        connection = self._connect()
        try:
            with connection.cursor() as cursor:
                cursor.execute(
                    """
                    CREATE TABLE IF NOT EXISTS metro_start_state (
                        id TINYINT NOT NULL PRIMARY KEY,
                        payload LONGTEXT NOT NULL,
                        revision BIGINT NOT NULL,
                        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
                            ON UPDATE CURRENT_TIMESTAMP
                    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                    """
                )
            connection.commit()
        except Exception as error:  # noqa: BLE001
            raise StoreError(f"mysql schema init failed: {error}") from error
        finally:
            connection.close()

    def get(self) -> tuple[Any, int, str | None]:
        connection = self._connect()
        try:
            with connection.cursor() as cursor:
                cursor.execute(
                    "SELECT payload, revision, "
                    "DATE_FORMAT(updated_at, '%%Y-%%m-%%dT%%H:%%i:%%SZ') AS updated_at "
                    "FROM metro_start_state WHERE id = 1"
                )
                row = cursor.fetchone()
        except Exception as error:  # noqa: BLE001
            raise StoreError(f"mysql read failed: {error}") from error
        finally:
            connection.close()

        if row is None:
            return None, 0, None
        return json.loads(row["payload"]), int(row["revision"]), row["updated_at"]

    def put(self, data: Any, base_revision: int | None) -> int:
        payload = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
        connection = self._connect()
        try:
            with connection.cursor() as cursor:
                cursor.execute(
                    "SELECT payload, revision FROM metro_start_state WHERE id = 1 FOR UPDATE"
                )
                row = cursor.fetchone()
                current_revision = int(row["revision"]) if row else 0

                if base_revision is not None and int(base_revision) != current_revision:
                    connection.rollback()
                    raise ConflictError(
                        current_revision,
                        json.loads(row["payload"]) if row else None,
                    )

                revision = current_revision + 1
                cursor.execute(
                    """
                    INSERT INTO metro_start_state (id, payload, revision)
                    VALUES (1, %s, %s)
                    ON DUPLICATE KEY UPDATE
                        payload = VALUES(payload),
                        revision = VALUES(revision)
                    """,
                    (payload, revision),
                )
            connection.commit()
        except ConflictError:
            raise
        except Exception as error:  # noqa: BLE001
            connection.rollback()
            raise StoreError(f"mysql write failed: {error}") from error
        finally:
            connection.close()

        return revision


def create_store(config: dict[str, Any]) -> BaseStore:
    backend = config.get("backend", "sqlite")
    if backend == "mysql":
        return MySQLStore(config.get("mysql", {}))
    return SQLiteStore(config.get("sqlite", {}).get("path", "data/metro-start.db"))
