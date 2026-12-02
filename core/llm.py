"""OpenAI 相容模型服務封裝。"""

from __future__ import annotations

import json
from collections.abc import Sequence

from openai import AsyncOpenAI
from pydantic import BaseModel, ConfigDict, ValidationError

from core.memory import Message


class LLMReply(BaseModel):
    """模型回覆的嚴格資料格式。"""

    model_config = ConfigDict(extra="forbid")

    reply: str
    emotion: str


SYSTEM_PROMPT = """你是使用者的個人 AI 夥伴。所有自然語言回覆必須使用繁體中文。
請只輸出一個 JSON 物件，不要加入 Markdown 或其他文字。格式必須是：
{"reply":"繁體中文回覆","emotion":"neutral|happy|sad|angry|surprised"}
emotion 只能是 neutral、happy、sad、angry、surprised 其中之一。"""


class LLMService:
    """呼叫外部 OpenAI 相容 Chat Completions API。"""

    def __init__(
        self,
        *,
        base_url: str,
        api_key: str,
        model: str,
        timeout_seconds: float,
    ) -> None:
        self.model = model
        self.client = AsyncOpenAI(
            base_url=base_url,
            api_key=api_key,
            timeout=timeout_seconds,
        )

    async def chat(self, history: Sequence[Message], message: str) -> LLMReply:
        """送出完整歷史與新訊息，並驗證模型 JSON。"""

        messages = [{"role": "system", "content": SYSTEM_PROMPT}]
        messages.extend(
            {"role": item.role, "content": item.content} for item in history
        )
        messages.append({"role": "user", "content": message})

        completion = await self.client.chat.completions.create(
            model=self.model,
            messages=messages,
            response_format={"type": "json_object"},
        )
        content = completion.choices[0].message.content
        if not content:
            raise ValueError("模型回傳空白內容")

        try:
            payload = json.loads(content)
            return LLMReply.model_validate(payload)
        except (json.JSONDecodeError, ValidationError) as error:
            raise ValueError("模型回傳的 JSON 格式無效") from error

    async def close(self) -> None:
        """釋放底層 HTTP 連線。"""

        await self.client.close()
