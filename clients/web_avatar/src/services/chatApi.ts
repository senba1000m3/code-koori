import { isEmotion, type ChatResponse } from "../types";

const CORE_API_URL = (import.meta.env.VITE_CORE_API_URL ?? "http://127.0.0.1:8000").replace(
  /\/$/,
  "",
);

interface ErrorPayload {
  detail?: string;
}

export async function sendChatMessage(
  userId: string,
  message: string,
  signal?: AbortSignal,
): Promise<ChatResponse> {
  const response = await fetch(`${CORE_API_URL}/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ user_id: userId, message, source: "desktop" }),
    signal,
  });

  if (!response.ok) {
    let detail = `Core API 回傳 ${response.status}`;
    try {
      const payload = (await response.json()) as ErrorPayload;
      if (payload.detail) detail = payload.detail;
    } catch {
      // 非 JSON 錯誤仍使用狀態碼提示。
    }
    throw new Error(detail);
  }

  const payload = (await response.json()) as Partial<ChatResponse>;
  if (typeof payload.reply !== "string" || !isEmotion(payload.emotion)) {
    throw new Error("Core API 回傳了無效格式。");
  }
  return { reply: payload.reply, emotion: payload.emotion };
}
