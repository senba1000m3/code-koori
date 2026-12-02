"""AI Companion Core FastAPI 進入點。"""

from __future__ import annotations

import asyncio
import os
from collections import defaultdict
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Literal

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from openai import APIConnectionError, APIStatusError, APITimeoutError, BadRequestError
from pydantic import BaseModel, ConfigDict, Field, field_validator

from core.llm import LLMService
from core.memory import MemoryStore

load_dotenv()

Emotion = Literal["neutral", "happy", "sad", "angry", "surprised"]
Source = Literal["discord", "desktop", "other"]


class ChatRequest(BaseModel):
    """所有外殼共用的聊天請求。"""

    model_config = ConfigDict(extra="forbid")

    user_id: str = Field(min_length=1, max_length=200)
    message: str = Field(min_length=1, max_length=20_000)
    source: Source

    @field_validator("user_id", "message")
    @classmethod
    def reject_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("不得為空白")
        return value


class ChatResponse(BaseModel):
    reply: str
    emotion: Emotion


class HealthResponse(BaseModel):
    status: Literal["ok", "degraded"]
    database: Literal["ok", "error"]


def _resolve_database_path() -> Path:
    configured = Path(os.getenv("DATABASE_PATH", "memory.db"))
    if configured.is_absolute():
        return configured
    project_root = Path(__file__).resolve().parent.parent
    return project_root / configured


def _create_llm_service() -> LLMService:
    model = os.getenv("LLM_MODEL", "").strip()
    if not model:
        # 服務仍可啟動並提供健康檢查；聊天時會回報設定問題。
        model = "__not_configured__"
    return LLMService(
        base_url=os.getenv("LLM_BASE_URL", "http://127.0.0.1:11434/v1"),
        api_key=os.getenv("LLM_API_KEY", "ollama"),
        model=model,
        timeout_seconds=float(os.getenv("LLM_TIMEOUT_SECONDS", "120")),
    )


memory_store = MemoryStore(_resolve_database_path())
llm_service = _create_llm_service()
user_locks: defaultdict[str, asyncio.Lock] = defaultdict(asyncio.Lock)


@asynccontextmanager
async def lifespan(_: FastAPI):
    await asyncio.to_thread(memory_store.initialize)
    yield
    await llm_service.close()


app = FastAPI(
    title="AI Companion Core API",
    description="供 Discord、桌面程式與其他外殼共用的 AI 大腦與記憶服務。",
    version="0.1.0",
    lifespan=lifespan,
)

configured_origins = [
    item.strip()
    for item in os.getenv(
        "CORS_ORIGINS",
        "http://127.0.0.1:5173,http://localhost:5173",
    ).split(",")
    if item.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=configured_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type"],
)


@app.get("/health", response_model=HealthResponse)
async def health() -> HealthResponse:
    database_ok = await asyncio.to_thread(memory_store.ping)
    return HealthResponse(
        status="ok" if database_ok else "degraded",
        database="ok" if database_ok else "error",
    )


@app.post("/chat", response_model=ChatResponse)
async def chat(request: ChatRequest) -> ChatResponse:
    if llm_service.model == "__not_configured__":
        raise HTTPException(status_code=503, detail="尚未設定 LLM_MODEL。")

    async with user_locks[request.user_id]:
        history = await asyncio.to_thread(memory_store.get_history, request.user_id)
        try:
            result = await llm_service.chat(history, request.message)
            response = ChatResponse(reply=result.reply.strip(), emotion=result.emotion)
        except APITimeoutError as error:
            raise HTTPException(status_code=504, detail="模型服務回應逾時。") from error
        except APIConnectionError as error:
            raise HTTPException(status_code=503, detail="目前無法連線至模型服務。") from error
        except BadRequestError as error:
            raise HTTPException(
                status_code=502,
                detail="模型拒絕請求，可能是完整對話已超過上下文限制。",
            ) from error
        except APIStatusError as error:
            raise HTTPException(
                status_code=502,
                detail=f"模型服務回傳錯誤（狀態碼 {error.status_code}）。",
            ) from error
        except (ValueError, IndexError) as error:
            raise HTTPException(status_code=502, detail=str(error)) from error

        await asyncio.to_thread(
            memory_store.append_exchange,
            user_id=request.user_id,
            user_message=request.message,
            assistant_message=response.reply,
            source=request.source,
        )
        return response
