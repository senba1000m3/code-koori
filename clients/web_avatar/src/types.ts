export const EMOTIONS = ["neutral", "happy", "sad", "angry", "surprised"] as const;

export type Emotion = (typeof EMOTIONS)[number];
export type AvatarMode = "live2d" | "vrm";
export type ChatRole = "user" | "assistant";

export const EMOTION_LABELS: Record<Emotion, string> = {
  neutral: "平靜",
  happy: "開心",
  sad: "難過",
  angry: "生氣",
  surprised: "驚訝",
};

export interface ChatMessage {
  id: string;
  role: ChatRole;
  content: string;
  emotion?: Emotion;
}

export interface ChatResponse {
  reply: string;
  emotion: Emotion;
}

export interface AvatarAdapter {
  initialize(container: HTMLElement): Promise<void>;
  setEmotion(emotion: Emotion): void;
  setMouthOpen(value: number): void;
  update(deltaSeconds: number): void;
  resize(): void;
  setActive(active: boolean): void;
  dispose(): void;
}

export function isEmotion(value: unknown): value is Emotion {
  return typeof value === "string" && EMOTIONS.includes(value as Emotion);
}
