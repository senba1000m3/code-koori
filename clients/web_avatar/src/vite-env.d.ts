/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_CORE_API_URL?: string;
  readonly VITE_LIVE2D_MODEL_URL?: string;
  readonly VITE_VRM_MODEL_URL?: string;
  readonly VITE_VRMA_ANIMATION_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

interface Window {
  Live2DCubismCore?: unknown;
}
