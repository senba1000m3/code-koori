from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor

from core.memory import MemoryStore


def test_memory_isolated_by_user_and_keeps_order(tmp_path):
    store = MemoryStore(tmp_path / "memory.db")
    store.append_exchange(
        user_id="user-a",
        user_message="第一問",
        assistant_message="第一答",
        source="desktop",
    )
    store.append_exchange(
        user_id="user-b",
        user_message="另一位使用者",
        assistant_message="另一份記憶",
        source="discord",
    )
    store.append_exchange(
        user_id="user-a",
        user_message="第二問",
        assistant_message="第二答",
        source="discord",
    )

    assert [(item.role, item.content) for item in store.get_history("user-a")] == [
        ("user", "第一問"),
        ("assistant", "第一答"),
        ("user", "第二問"),
        ("assistant", "第二答"),
    ]
    assert [item.content for item in store.get_history("user-b")] == [
        "另一位使用者",
        "另一份記憶",
    ]


def test_memory_supports_concurrent_writes(tmp_path):
    store = MemoryStore(tmp_path / "memory.db")

    def write(index: int) -> None:
        store.append_exchange(
            user_id=f"user-{index}",
            user_message="你好",
            assistant_message="嗨",
            source="other",
        )

    with ThreadPoolExecutor(max_workers=4) as executor:
        list(executor.map(write, range(8)))

    assert all(len(store.get_history(f"user-{index}")) == 2 for index in range(8))
    assert store.ping() is True
