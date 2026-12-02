import { describe, expect, it } from "vitest";

import { isEmotion } from "./types";

describe("isEmotion", () => {
  it("接受 API 支援的情緒", () => {
    expect(isEmotion("happy")).toBe(true);
    expect(isEmotion("surprised")).toBe(true);
  });

  it("拒絕未知情緒", () => {
    expect(isEmotion("excited")).toBe(false);
    expect(isEmotion(null)).toBe(false);
  });
});
