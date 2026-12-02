from clients.discord_bot import split_message


def test_split_message_keeps_discord_limit():
    chunks = split_message("第一段\n" + "字" * 2_100)

    assert len(chunks) == 3
    assert all(len(chunk) <= 2_000 for chunk in chunks)
    assert "".join(chunks).replace("\n", "") == ("第一段" + "字" * 2_100)


def test_split_message_handles_empty_reply():
    assert split_message("   ") == ["（AI 回傳了空白訊息）"]
