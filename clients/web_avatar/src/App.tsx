import { FormEvent, useEffect, useRef, useState } from "react";

import { AvatarStage } from "./components/AvatarStage";
import { sendChatMessage } from "./services/chatApi";
import { EMOTION_LABELS, type AvatarMode, type ChatMessage, type Emotion } from "./types";

const USER_ID_KEY = "ai-companion:user-id";

function createMessage(role: ChatMessage["role"], content: string, emotion?: Emotion): ChatMessage {
  return { id: crypto.randomUUID(), role, content, emotion };
}

export default function App() {
  const [mode, setMode] = useState<AvatarMode>("live2d");
  const [emotion, setEmotion] = useState<Emotion>("neutral");
  const [userId, setUserId] = useState(() => localStorage.getItem(USER_ID_KEY) ?? "");
  const [settingsOpen, setSettingsOpen] = useState(!userId);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([
    createMessage("assistant", "歡迎回來。今天想和我聊些什麼？", "neutral"),
  ]);
  const endRef = useRef<HTMLDivElement>(null);
  const requestController = useRef<AbortController | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  useEffect(() => () => requestController.current?.abort(), []);

  const saveUserId = () => {
    const normalized = userId.trim();
    if (!normalized) {
      setError("請先輸入使用者 ID。若要與 Discord 共用記憶，請填入 Discord 使用者 ID。");
      return;
    }
    localStorage.setItem(USER_ID_KEY, normalized);
    setUserId(normalized);
    setSettingsOpen(false);
    setError("");
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const message = input.trim();
    const normalizedUserId = userId.trim();
    if (!normalizedUserId) {
      setSettingsOpen(true);
      setError("請先設定使用者 ID。 ");
      return;
    }
    if (!message || sending) return;

    setMessages((current) => [...current, createMessage("user", message)]);
    setInput("");
    setError("");
    setSending(true);
    requestController.current = new AbortController();

    try {
      const response = await sendChatMessage(
        normalizedUserId,
        message,
        requestController.current.signal,
      );
      setEmotion(response.emotion);
      setMessages((current) => [
        ...current,
        createMessage("assistant", response.reply, response.emotion),
      ]);
    } catch (caught) {
      if (caught instanceof DOMException && caught.name === "AbortError") return;
      setError(caught instanceof Error ? caught.message : "無法送出訊息。 ");
    } finally {
      setSending(false);
      requestController.current = null;
    }
  };

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="brand">
          <span className="brand__sigil" aria-hidden="true">氷</span>
          <div>
            <strong>AI 夥伴</strong>
            <small><i /> 記憶同步核心</small>
          </div>
        </div>

        <div className="topbar__actions">
          <div className="mode-switch" role="group" aria-label="角色顯示模式">
            <button
              type="button"
              className={mode === "live2d" ? "is-active" : ""}
              onClick={() => setMode("live2d")}
              aria-pressed={mode === "live2d"}
            >
              Live2D
            </button>
            <button
              type="button"
              className={mode === "vrm" ? "is-active" : ""}
              onClick={() => setMode("vrm")}
              aria-pressed={mode === "vrm"}
            >
              3D
            </button>
          </div>
          <button
            type="button"
            className="icon-button"
            onClick={() => setSettingsOpen((open) => !open)}
            aria-label="使用者設定"
            aria-expanded={settingsOpen}
          >
            ⚙
          </button>
        </div>
      </header>

      <section className="workspace">
        <div className="visual-panel">
          <AvatarStage mode={mode} emotion={emotion} />
          <div className="visual-copy">
            <span>夥伴 / 在線</span>
            <h1>同一個靈魂，<br />陪你走過每個介面。</h1>
          </div>
        </div>

        <aside className="chat-panel" aria-label="聊天區">
          {settingsOpen && (
            <section className="settings-card">
              <div>
                <strong>共用記憶身分</strong>
                <p>填入 Discord 使用者 ID，即可讓兩端讀取同一份記憶。</p>
              </div>
              <label>
                <span>使用者 ID</span>
                <input
                  value={userId}
                  onChange={(event) => setUserId(event.target.value)}
                  placeholder="例如：123456789012345678"
                  maxLength={200}
                />
              </label>
              <button type="button" onClick={saveUserId}>儲存設定</button>
            </section>
          )}

          <div className="chat-heading">
            <div>
              <span className="eyebrow">私人頻道</span>
              <h2>和夥伴說說話</h2>
            </div>
            <span className="emotion-chip">{EMOTION_LABELS[emotion]}</span>
          </div>

          <div className="message-list" aria-live="polite">
            {messages.map((message) => (
              <article key={message.id} className={`message message--${message.role}`}>
                <span>{message.role === "assistant" ? "夥伴" : "你"}</span>
                <p>{message.content}</p>
              </article>
            ))}
            {sending && (
              <article className="message message--assistant message--thinking">
                <span>夥伴</span>
                <p><i /><i /><i /></p>
              </article>
            )}
            <div ref={endRef} />
          </div>

          {error && <div className="error-banner" role="alert">{error}</div>}

          <form className="composer" onSubmit={submit}>
            <textarea
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  event.currentTarget.form?.requestSubmit();
                }
              }}
              placeholder="輸入訊息……"
              rows={2}
              maxLength={20_000}
              disabled={sending}
            />
            <div className="composer__footer">
              <span>Enter 傳送 · Shift + Enter 換行</span>
              <button type="submit" disabled={sending || !input.trim()}>
                {sending ? "等待中" : "傳送"}
              </button>
            </div>
          </form>
        </aside>
      </section>
    </main>
  );
}
