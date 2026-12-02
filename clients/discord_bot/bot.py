"""Discord 外殼：只負責轉送訊息至 Core API。"""

from __future__ import annotations

import os
import re

import discord
import httpx
from dotenv import load_dotenv

load_dotenv()

DISCORD_MESSAGE_LIMIT = 2_000


def split_message(message: str, limit: int = DISCORD_MESSAGE_LIMIT) -> list[str]:
    """依 Discord 長度限制分段，優先在換行處切割。"""

    chunks: list[str] = []
    remaining = message.strip()
    while remaining:
        if len(remaining) <= limit:
            chunks.append(remaining)
            break
        split_at = remaining.rfind("\n", 0, limit + 1)
        if split_at <= 0:
            split_at = limit
        chunks.append(remaining[:split_at].rstrip())
        remaining = remaining[split_at:].lstrip()
    return chunks or ["（AI 回傳了空白訊息）"]


class CompanionBot(discord.Client):
    def __init__(self, *, core_api_url: str) -> None:
        intents = discord.Intents.default()
        intents.message_content = True
        super().__init__(intents=intents)
        self.core_api_url = core_api_url.rstrip("/")
        self.http: httpx.AsyncClient | None = None

    async def setup_hook(self) -> None:
        self.http = httpx.AsyncClient(timeout=httpx.Timeout(130.0))

    async def close(self) -> None:
        if self.http is not None:
            await self.http.aclose()
        await super().close()

    async def on_ready(self) -> None:
        if self.user is not None:
            print(f"Discord Bot 已登入：{self.user}（{self.user.id}）")

    async def on_message(self, message: discord.Message) -> None:
        if message.author.bot or self.user is None:
            return

        is_dm = isinstance(message.channel, discord.DMChannel)
        is_mentioned = self.user in message.mentions
        if not is_dm and not is_mentioned:
            return

        content = message.content
        if is_mentioned:
            content = re.sub(rf"<@!?{self.user.id}>", "", content).strip()
        if not content:
            await message.reply("請告訴我你想聊什麼。", mention_author=False)
            return

        if self.http is None:
            await message.reply("Discord 連線尚未準備完成，請稍後再試。", mention_author=False)
            return

        async with message.channel.typing():
            try:
                response = await self.http.post(
                    f"{self.core_api_url}/chat",
                    json={
                        "user_id": str(message.author.id),
                        "message": content,
                        "source": "discord",
                    },
                )
                response.raise_for_status()
                reply = response.json()["reply"]
            except httpx.TimeoutException:
                reply = "模型思考太久了，請稍後再試。"
            except httpx.HTTPStatusError as error:
                detail = "Core API 暫時無法處理訊息。"
                try:
                    detail = error.response.json().get("detail", detail)
                except ValueError:
                    pass
                reply = f"發生錯誤：{detail}"
            except (httpx.HTTPError, KeyError, ValueError):
                reply = "目前無法連線到 AI 大腦，請確認 Core API 已啟動。"

        for index, chunk in enumerate(split_message(reply)):
            if index == 0:
                await message.reply(chunk, mention_author=False)
            else:
                await message.channel.send(chunk)


def main() -> None:
    token = os.getenv("DISCORD_TOKEN", "").strip()
    if not token:
        raise RuntimeError("尚未設定 DISCORD_TOKEN。")
    bot = CompanionBot(core_api_url=os.getenv("CORE_API_URL", "http://127.0.0.1:8000"))
    bot.run(token)


if __name__ == "__main__":
    main()
