# AI Companion

這是一個「大腦與外殼分離」的個人 AI 夥伴骨架。FastAPI Core 統一管理模型呼叫與 SQLite 對話記憶，Discord Bot 與 Web Avatar 只透過 HTTP API 溝通。

## 快速開始

### 1. 啟動 Core API

```powershell
# 在 Repo 根目錄執行
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
# 編輯 .env，填入 LLM 與 Discord 設定
uvicorn core.main:app --reload --host 127.0.0.1 --port 8000
```

健康檢查位於 `http://127.0.0.1:8000/health`，互動式 API 文件位於 `http://127.0.0.1:8000/docs`。

### 2. 啟動 Web Avatar

建議使用 Node.js 22 LTS；Vite 與 Vitest 不支援奇數版 Node.js。

```powershell
cd clients/web_avatar
npm install
Copy-Item .env.example .env
npm run dev
```

瀏覽器開啟 `http://127.0.0.1:5173`。第一次使用時請在設定中輸入使用者 ID；若填入 Discord 使用者 ID，兩端就會共用記憶。

角色模型與 Live2D Cubism Core 不隨專案散布，放置方式請看 `clients/web_avatar/public/ASSETS.md`。缺少模型時聊天功能仍可正常使用。

### 3. 啟動 Discord Bot

```powershell
# 在 Repo 根目錄執行
python -m clients.discord_bot
```

Discord Developer Portal 必須開啟 Message Content Intent。Bot 只會回覆私訊或提及它的訊息。

## API

`POST /chat`

```json
{
  "user_id": "123456789",
  "message": "今天過得如何？",
  "source": "desktop"
}
```

```json
{
  "reply": "今天很平靜，也很高興見到你。",
  "emotion": "happy"
}
```

目前每次呼叫都會將該使用者的完整歷史送給模型。SQLite 會永久保存對話，但尚未加入摘要、向量檢索、TTS 或 STT。

## 測試

```powershell
pytest
cd clients/web_avatar
npm run test
npm run build
```
