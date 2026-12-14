import { expect, it } from "vitest";
import { forgotPasswordBody, parseResetTarget, resetErrorText, resetPasswordBody } from "./password-reset";

it("email keeps the email flow, a mobile goes to WhatsApp", () => {
  expect(parseResetTarget("Rider@Mail.com")).toEqual({ kind: "email", email: "rider@mail.com" });
  const phone = parseResetTarget("+20 101 234 5678")!;
  expect(forgotPasswordBody(phone)).toEqual({ phone: "01012345678", channel: "whatsapp" });
  expect(resetPasswordBody(phone, "123456", "new-password")).toEqual({ phone: "01012345678", channel: "whatsapp", code: "123456", newPassword: "new-password" });
  expect(parseResetTarget("12345")).toBeNull();
});

it("tells the rider to use email while mobile reset is not deployed", () => {
  expect(resetErrorText(parseResetTarget("01012345678"), 404)).toContain("الإيميل");
});
