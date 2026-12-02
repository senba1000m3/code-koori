from __future__ import annotations

from fastapi.testclient import TestClient

from core.llm import LLMReply
from core.memory import MemoryStore
import core.main as main


class FakeLLMService:
    model = "test-model"

    async def chat(self, history, message):
        assert message == "今天好嗎？"
        return LLMReply(reply="很好，很高興見到你。", emotion="happy")

    async def close(self):
        return None


def test_chat_writes_valid_exchange(monkeypatch, tmp_path):
    store = MemoryStore(tmp_path / "memory.db")
    monkeypatch.setattr(main, "memory_store", store)
    monkeypatch.setattr(main, "llm_service", FakeLLMService())
    main.user_locks.clear()

    with TestClient(main.app) as client:
        response = client.post(
            "/chat",
            json={
                "user_id": "discord-123",
                "message": "今天好嗎？",
                "source": "discord",
            },
        )

    assert response.status_code == 200
    assert response.json() == {"reply": "很好，很高興見到你。", "emotion": "happy"}
    assert [item.content for item in store.get_history("discord-123")] == [
        "今天好嗎？",
        "很好，很高興見到你。",
    ]


def test_chat_rejects_blank_message(monkeypatch, tmp_path):
    monkeypatch.setattr(main, "memory_store", MemoryStore(tmp_path / "memory.db"))
    monkeypatch.setattr(main, "llm_service", FakeLLMService())

    with TestClient(main.app) as client:
        response = client.post(
            "/chat",
            json={"user_id": "user", "message": "   ", "source": "desktop"},
        )

    assert response.status_code == 422


def test_health_reports_database(monkeypatch, tmp_path):
    monkeypatch.setattr(main, "memory_store", MemoryStore(tmp_path / "memory.db"))
    monkeypatch.setattr(main, "llm_service", FakeLLMService())

    with TestClient(main.app) as client:
        response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok", "database": "ok"}
