# AI Companion 專案需求與開發規範

## 專案目標

打造一個跨平台個人 AI 夥伴：在家透過 Live2D／VRM 視覺前端互動，外出時透過 Discord 使用，其他桌面程式、遊戲引擎、網頁或腳本也能呼叫同一個 AI 大腦與記憶。

核心原則是「大腦與外殼分離」。`core/` 負責模型、人格與記憶，`clients/` 只負責輸入輸出。所有外殼使用相同 `user_id` 時，必須取得同一份對話歷史。

## 目前架構

```text
Code_Koori/
├── core/                       # FastAPI 大腦、LLM 與 SQLite 記憶
├── clients/
│   ├── discord_bot/            # Discord 私訊／提及外殼
│   │   ├── __main__.py         # `python -m clients.discord_bot` 入口
│   │   └── bot.py              # Bot 行為與 Core API 轉送
│   └── web_avatar/             # React + TypeScript + Vite 視覺前端
├── tests/                      # Python 測試
├── .env.example
├── requirements.txt
└── memory.db                   # 執行時自動建立，不納入 Git
```

- Core 使用 Python、FastAPI、Pydantic、AsyncOpenAI 與 SQLite。
- LLM 是獨立的 OpenAI 相容服務，可接 Ollama、vLLM 或雲端 API；Core 不直接載入 GPU 模型。
- Web Avatar 使用 React、TypeScript 與 Vite，目前不使用 Svelte 或 Tauri。
- Discord Bot 使用 `discord.py` 與共用的 Core HTTP API。

## Core API 契約

Core 預設運行於 `http://127.0.0.1:8000`，並提供 CORS 給本機 Web 前端與其他合法來源。

### `POST /chat`

Request：

```json
{
  "user_id": "string",
  "message": "string",
  "source": "discord | desktop | other"
}
```

Response：

```json
{
  "reply": "繁體中文回覆",
  "emotion": "neutral | happy | sad | angry | surprised"
}
```

- LLM 必須以 JSON object 模式回覆並由 Pydantic 再次驗證。
- 所有自然語言回覆與錯誤訊息使用繁體中文。
- SQLite 永久保存完整歷史。目前每次請求會送出該使用者的全部歷史，不自動截斷或摘要。
- 同一 `user_id` 的同時請求必須維持順序，一問一答以同一個資料庫交易寫入。
- 模型連線、逾時、非法 JSON 與上下文超限必須轉成清楚的 API 錯誤，不得保存半段回覆。

### `GET /health`

回報 Core 與資料庫狀態，不得暴露 API Key、Token 或其他秘密。

## 客戶端需求

### Discord

- 開啟 Message Content Intent。
- 僅回覆私訊或明確提及 Bot 的訊息。
- 使用 Discord 使用者 ID 作為 `user_id`，`source` 固定為 `discord`。
- 使用非同步 HTTP Client，妥善處理逾時、Core 離線與 Discord 訊息長度限制。

### Web Avatar

- 預設顯示 Live2D，使用者可切換至 Three.js + `@pixiv/three-vrm` 的 VRM 3D 模式。
- Web 使用者 ID 儲存在 `localStorage`；輸入 Discord ID 時必須能共用 Discord 記憶。
- 聊天請求使用 `source: "desktop"`，Core URL 由 `VITE_CORE_API_URL` 設定。
- Live2D 與 VRM 實作共同的 Avatar Adapter：`initialize`、`setEmotion`、`setMouthOpen`、`update`、`resize`、`setActive`、`dispose`。
- 切換模式時保留已載入狀態並暫停非作用中渲染器，避免重複下載資產。
- 缺少模型或 Cubism Core 時仍須保留完整聊天功能，並顯示清楚的繁中安裝提示。
- 音量分析介面先保留；在 `/tts` 完成前不模擬語音或假對嘴。

## 角色資產與授權

- Live2D 模型、Cubism Core、VRM、VRMA、參考音檔及生成資產預設不納入 Git。
- 加入第三方資產前，必須檢查個人使用、商業使用、修改與再散布條款。
- Live2D 模型必須保留 `.model3.json` 引用的 `.moc3`、貼圖、表情、動作與物理檔相對路徑。
- 不假設所有模型都使用相同參數或表情名稱；以可設定映射處理 Cubism 版本與模型差異。
- UI、程式或文件不得暗示未經確認的角色資產可以公開散布。

## 語言與程式風格

- 溝通、UI、文件、系統回覆與程式碼註解一律使用繁體中文。
- 程式識別字與檔名使用有意義的英文，沿用 Python、React 與 TypeScript 生態慣例。
- 按責任拆分模組，優先沿用現有目錄與共用邏輯，避免讓 Core 與特定客戶端互相依賴。
- 機密只放在 `.env`，範例放在 `.env.example`；不得提交 Token、API Key、資料庫或本機生成產物。
- 修改 UI 時檢查桌面與窄視窗，不得造成主要控制項溢出或無法操作。

## 驗證與 Git 流程

提交前依變更範圍執行：

```powershell
python -m pytest -q
cd clients/web_avatar
npm run test
npm run build
```

- Commit 維持單一主題並使用 Conventional Commit，例如 `feat: add live2d model mapping`。
- 禁止加入 `Co-authored-by` trailer，也不把 AI 工具列為作者。
- 初始 `Init` 已推送。後續 commit 僅保留在本機，除非使用者明確要求 push。
- 推送、發布、建立遠端資源與修改公開可見狀態，都需要當次明確授權。

## 後續規劃

- `/tts`：串接 GPT-SoVITS、Fish Speech 或 CosyVoice，回傳可供 Discord 與 Web 播放的音訊。
- `/stt`：串接 faster-whisper 或 whisper.cpp。
- 長期記憶：加入摘要、向量檢索與可控的記憶管理，不破壞既有 `user_id` 契約。
- 桌面封裝：待 Web Avatar 穩定後再評估 Tauri，不在目前初始範圍內。
