# 角色資產放置方式

本專案不散布第三方角色模型或 Live2D Cubism Core。請確認你擁有資產的使用與再散布權利。

## Live2D（預設）

1. 從 Live2D Cubism SDK 取得 `live2dcubismcore.min.js`，放到：
   `public/vendor/live2dcubismcore.min.js`
2. 將 Hiyori 或自己的 Cubism 3/4 模型完整資料夾放到：
   `public/models/live2d/Hiyori/`
3. 預設入口為：
   `public/models/live2d/Hiyori/Hiyori.model3.json`

模型引用的貼圖、動作與表情檔必須維持相對目錄結構。若檔名不同，可在 `.env` 設定 `VITE_LIVE2D_MODEL_URL`。

## VRM 3D

將自己的 VRM 模型放到：

`public/models/vrm/avatar.vrm`

選用的 VRMA 待機動畫可放到：

`public/animations/idle_loop.vrma`

也可透過 `.env` 的 `VITE_VRM_MODEL_URL` 與 `VITE_VRMA_ANIMATION_URL` 修改路徑。

> 模型缺失不會影響聊天。舞台會顯示繁體中文提示，待資產就緒後重新整理即可。
