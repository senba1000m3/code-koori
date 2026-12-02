import * as PIXI from "pixi.js";
import { Live2DModel } from "pixi-live2d-display/cubism4";

import type { AvatarAdapter, Emotion } from "../types";

const MODEL_URL =
  import.meta.env.VITE_LIVE2D_MODEL_URL ?? "/models/live2d/Hiyori/Hiyori.model3.json";

const EXPRESSION_NAMES: Record<Emotion, string | null> = {
  neutral: null,
  happy: "happy",
  sad: "sad",
  angry: "angry",
  surprised: "surprised",
};

const PARAMETER_FALLBACKS: Record<Emotion, Record<string, number>> = {
  neutral: { ParamMouthForm: 0, ParamBrowLY: 0, ParamBrowRY: 0, ParamEyeLOpen: 1, ParamEyeROpen: 1 },
  happy: { ParamMouthForm: 1, ParamBrowLY: 0.25, ParamBrowRY: 0.25, ParamEyeLOpen: 0.8, ParamEyeROpen: 0.8 },
  sad: { ParamMouthForm: -0.7, ParamBrowLY: -0.5, ParamBrowRY: -0.5, ParamEyeLOpen: 0.75, ParamEyeROpen: 0.75 },
  angry: { ParamMouthForm: -0.8, ParamBrowLY: -0.8, ParamBrowRY: -0.8, ParamEyeLOpen: 0.7, ParamEyeROpen: 0.7 },
  surprised: { ParamMouthForm: 0.2, ParamBrowLY: 0.8, ParamBrowRY: 0.8, ParamEyeLOpen: 1.2, ParamEyeROpen: 1.2 },
};

interface CubismCoreModel {
  setParameterValueById(parameterId: string, value: number): void;
}

async function ensureCubismCore(): Promise<void> {
  if (window.Live2DCubismCore) return;

  await new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>("script[data-cubism-core]");
    const script = existing ?? document.createElement("script");
    script.addEventListener("load", () => resolve(), { once: true });
    script.addEventListener(
      "error",
      () => reject(new Error("尚未放入 Live2D Cubism Core。請查看 public/ASSETS.md。")),
      { once: true },
    );
    if (!existing) {
      script.src = "/vendor/live2dcubismcore.min.js";
      script.dataset.cubismCore = "true";
      document.head.appendChild(script);
    }
  });
}

export class Live2DAdapter implements AvatarAdapter {
  private app: PIXI.Application | null = null;
  private model: Live2DModel | null = null;
  private container: HTMLElement | null = null;

  async initialize(container: HTMLElement): Promise<void> {
    await ensureCubismCore();

    this.container = container;
    this.app = new PIXI.Application({
      backgroundAlpha: 0,
      antialias: true,
      autoStart: false,
      resizeTo: container,
    });
    this.app.view.classList.add("avatar-canvas");
    container.appendChild(this.app.view);

    this.model = await Live2DModel.from(MODEL_URL, {
      autoInteract: false,
      autoUpdate: false,
    });
    this.model.anchor.set(0.5, 0.5);
    this.app.stage.addChild(this.model);
    this.resize();
  }

  setEmotion(emotion: Emotion): void {
    if (!this.model) return;
    const expressionName = EXPRESSION_NAMES[emotion];
    if (expressionName) {
      void this.model.expression(expressionName).catch(() => {
        // 模型未定義同名表情時，仍會套用通用參數。
      });
    }

    const coreModel = this.model.internalModel.coreModel as CubismCoreModel;
    for (const [parameter, value] of Object.entries(PARAMETER_FALLBACKS[emotion])) {
      coreModel.setParameterValueById(parameter, value);
    }
  }

  setMouthOpen(value: number): void {
    const coreModel = this.model?.internalModel.coreModel as CubismCoreModel | undefined;
    coreModel?.setParameterValueById(
      "ParamMouthOpenY",
      Math.min(1, Math.max(0, value)),
    );
  }

  update(deltaSeconds: number): void {
    if (!this.app || !this.model) return;
    this.model.update(deltaSeconds * 1_000);
    this.app.renderer.render(this.app.stage);
  }

  resize(): void {
    if (!this.app || !this.model || !this.container) return;
    this.app.renderer.resize(this.container.clientWidth, this.container.clientHeight);
    const scale = Math.min(
      this.container.clientWidth / Math.max(1, this.model.width),
      this.container.clientHeight / Math.max(1, this.model.height),
    );
    this.model.scale.set(Math.min(scale, 1.2));
    this.model.position.set(this.container.clientWidth / 2, this.container.clientHeight / 2);
  }

  setActive(active: boolean): void {
    if (this.app) this.app.view.style.display = active ? "block" : "none";
  }

  dispose(): void {
    this.model?.destroy({ children: true, texture: false, baseTexture: false });
    this.app?.destroy(true, { children: true, texture: false, baseTexture: false });
    this.model = null;
    this.app = null;
    this.container = null;
  }
}
