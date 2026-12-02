import { useEffect, useRef, useState } from "react";

import { EMOTION_LABELS, type AvatarAdapter, type AvatarMode, type Emotion } from "../types";

interface AvatarStageProps {
  mode: AvatarMode;
  emotion: Emotion;
}

const MODE_LABELS: Record<AvatarMode, string> = {
  live2d: "Live2D",
  vrm: "3D VRM",
};

export function AvatarStage({ mode, emotion }: AvatarStageProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const adaptersRef = useRef<Partial<Record<AvatarMode, AvatarAdapter>>>({});
  const activeModeRef = useRef(mode);
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState<Partial<Record<AvatarMode, string>>>({});

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let disposed = false;
    let frameId = 0;
    let previousTime = performance.now();

    const ensureAdapter = async (targetMode: AvatarMode) => {
      activeModeRef.current = targetMode;
      Object.entries(adaptersRef.current).forEach(([key, adapter]) => {
        adapter?.setActive(key === targetMode);
      });
      if (adaptersRef.current[targetMode]) {
        setLoading(false);
        return;
      }

      setLoading(true);
      const adapter: AvatarAdapter =
        targetMode === "live2d"
          ? new (await import("../adapters/live2dAdapter")).Live2DAdapter()
          : new (await import("../adapters/vrmAdapter")).VRMAdapter();
      try {
        await adapter.initialize(container);
        if (disposed) {
          adapter.dispose();
          return;
        }
        adaptersRef.current[targetMode] = adapter;
        adapter.setEmotion(emotion);
        adapter.setActive(activeModeRef.current === targetMode);
        setErrors((current) => ({ ...current, [targetMode]: undefined }));
      } catch (error) {
        adapter.dispose();
        setErrors((current) => ({
          ...current,
          [targetMode]: error instanceof Error ? error.message : "角色載入失敗。",
        }));
      } finally {
        if (!disposed && activeModeRef.current === targetMode) setLoading(false);
      }
    };

    void ensureAdapter(mode);

    const render = (now: number) => {
      const deltaSeconds = Math.min((now - previousTime) / 1_000, 0.1);
      previousTime = now;
      adaptersRef.current[activeModeRef.current]?.update(deltaSeconds);
      frameId = requestAnimationFrame(render);
    };
    frameId = requestAnimationFrame(render);

    const resizeObserver = new ResizeObserver(() => {
      Object.values(adaptersRef.current).forEach((adapter) => adapter?.resize());
    });
    resizeObserver.observe(container);

    const handleModeChange = (event: Event) => {
      const nextMode = (event as CustomEvent<AvatarMode>).detail;
      void ensureAdapter(nextMode);
    };
    container.addEventListener("avatar-mode-change", handleModeChange);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      container.removeEventListener("avatar-mode-change", handleModeChange);
      Object.values(adaptersRef.current).forEach((adapter) => adapter?.dispose());
      adaptersRef.current = {};
    };
    // 模式變更透過下一個 effect 發送事件，避免重建渲染器。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    activeModeRef.current = mode;
    containerRef.current?.dispatchEvent(
      new CustomEvent<AvatarMode>("avatar-mode-change", { detail: mode }),
    );
  }, [mode]);

  useEffect(() => {
    adaptersRef.current[activeModeRef.current]?.setEmotion(emotion);
  }, [emotion]);

  const error = errors[mode];

  return (
    <div className="avatar-stage" ref={containerRef} aria-label={`${MODE_LABELS[mode]} 角色舞台`}>
      <div className="stage-glow" aria-hidden="true" />
      {(loading || error) && (
        <div className="stage-state" role="status">
          <div className="stage-state__mark">{error ? "◇" : "◌"}</div>
          <strong>{error ? `${MODE_LABELS[mode]} 尚未就緒` : `正在載入 ${MODE_LABELS[mode]}`}</strong>
          <span>
            {error ?? "第一次載入模型可能需要一些時間。"}
          </span>
          {error && <small>聊天功能不受影響，資產放置方式請查看 public/ASSETS.md。</small>}
        </div>
      )}
      <div className="stage-caption" aria-hidden="true">
        <span>{MODE_LABELS[mode]}</span>
        <i />
        <span>{EMOTION_LABELS[emotion]}</span>
      </div>
    </div>
  );
}
