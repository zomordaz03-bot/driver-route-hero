import { describe, expect, it } from "vitest";
import { cleanChatText, MAX_CHAT_LENGTH } from "./order-chat";

describe("order chat text", () => {
  it("rejects empty and over-long messages", () => {
    expect(cleanChatText("   ")).toBeNull();
    expect(cleanChatText("a".repeat(MAX_CHAT_LENGTH + 1))).toBeNull();
    expect(cleanChatText("  وصلت   يا فندم ")).toBe("وصلت يا فندم");
  });
});
