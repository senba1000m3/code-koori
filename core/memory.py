"""SQLite 對話記憶存取層。"""

from __future__ import annotations

import sqlite3
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from threading import Lock
from typing import Literal

Role = Literal["user", "assistant"]
Source = Literal["discord", "desktop", "other"]


@dataclass(frozen=True, slots=True)
class Message:
    """提供給模型的單則歷史訊息。"""

    role: Role
    content: str


class MemoryStore:
    """以短連線與交易操作 SQLite，避免跨執行緒共用連線。"""

    def __init__(self, database_path: str | Path) -> None:
        self.database_path = Path(database_path)
        self._initialize_lock = Lock()
        self._initialized = False

    def _connect(self) -> sqlite3.Connection:
        connection = sqlite3.connect(self.database_path, timeout=10)
        connection.row_factory = sqlite3.Row
        connection.execute("PRAGMA journal_mode=WAL")
        connection.execute("PRAGMA foreign_keys=ON")
        connection.execute("PRAGMA busy_timeout=10000")
        return connection

    def initialize(self) -> None:
        """自動建立資料表；重複呼叫不會破壞既有資料。"""

        if self._initialized:
            return

        with self._initialize_lock:
            if self._initialized:
                return
            self.database_path.parent.mkdir(parents=True, exist_ok=True)
            with self._connect() as connection:
                connection.executescript(
                    """
                    CREATE TABLE IF NOT EXISTS messages (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        user_id TEXT NOT NULL,
                        role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
                        content TEXT NOT NULL,
                        source TEXT NOT NULL CHECK (source IN ('discord', 'desktop', 'other')),
                        created_at TEXT NOT NULL
                    );

                    CREATE INDEX IF NOT EXISTS idx_messages_user_id_id
                    ON messages(user_id, id);
                    """
                )
            self._initialized = True

    def get_history(self, user_id: str) -> list[Message]:
        """依寫入順序取得指定使用者的完整歷史。"""

        self.initialize()
        with self._connect() as connection:
            rows = connection.execute(
                """
                SELECT role, content
                FROM messages
                WHERE user_id = ?
                ORDER BY id ASC
                """,
                (user_id,),
            ).fetchall()
        return [Message(role=row["role"], content=row["content"]) for row in rows]

    def append_exchange(
        self,
        *,
        user_id: str,
        user_message: str,
        assistant_message: str,
        source: Source,
    ) -> None:
        """以單一交易寫入一問一答，避免只留下半段對話。"""

        self.initialize()
        created_at = datetime.now(timezone.utc).isoformat()
        with self._connect() as connection:
            connection.execute("BEGIN IMMEDIATE")
            connection.executemany(
                """
                INSERT INTO messages (user_id, role, content, source, created_at)
                VALUES (?, ?, ?, ?, ?)
                """,
                (
                    (user_id, "user", user_message, source, created_at),
                    (user_id, "assistant", assistant_message, source, created_at),
                ),
            )
            connection.commit()

    def ping(self) -> bool:
        """確認資料庫可連線與查詢。"""

        try:
            self.initialize()
            with self._connect() as connection:
                connection.execute("SELECT 1").fetchone()
            return True
        except sqlite3.Error:
            return False
