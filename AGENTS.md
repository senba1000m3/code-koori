# AI Companion 專案指引

- 每次開始或接續工作時，先完整閱讀根目錄的 [REQUIREMENTS.md](REQUIREMENTS.md)，再確認目前分支與工作區狀態。
- 保留使用者既有修改。若工作區不乾淨，先判斷變更來源與是否和本次工作重疊，不得擅自覆蓋或丟棄。
- 所有對話、UI、系統訊息、文件與程式碼註解使用繁體中文；程式識別字與檔名使用有意義的英文。
- Core 與各種外殼必須維持低耦合。跨端功能一律透過公開 HTTP／WebSocket 介面整合，不得讓 Discord 或視覺前端直接讀寫記憶資料庫。
- 修改 `POST /chat`、記憶格式、情緒列舉或 Avatar Adapter 時，同步檢查所有客戶端與測試。
- 提交前執行和變更相關的 Python 測試、前端測試與 production build，並在交付時回報實際結果。
- Git commit 保持單一主題，使用簡短 Conventional Commit 訊息，不加入 `Co-authored-by` 或 AI 作者資訊。
- `Init` 已推送至遠端。後續可以建立本機 commit，但除非使用者當次明確要求，禁止 push、發布或建立遠端資源。
- 第三方 Live2D、VRM、VRMA、Cubism Core、語音與其他角色資產不得提交，除非已確認授權並取得使用者明確要求。
