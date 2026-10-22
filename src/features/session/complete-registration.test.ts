import { expect, it, vi } from "vitest";
import { completeRegistration } from "./complete-registration";

it("opens the app immediately while registration documents are still uploading", async () => {
  let finish: ((value: { uploaded: number }) => void) | undefined;
  const upload = new Promise<{ uploaded: number }>((resolve) => { finish = resolve; });
  const openApp = vi.fn();
  const pending = completeRegistration(openApp, () => upload);
  expect(openApp).toHaveBeenCalledOnce();
  finish?.({ uploaded: 1 });
  expect(await pending).toEqual({ uploaded: 1 });
});

it("does not undo app access when document upload fails", async () => {
  const openApp = vi.fn();
  await expect(completeRegistration(openApp, () => Promise.reject(new Error("upload failed")))).rejects.toThrow("upload failed");
  expect(openApp).toHaveBeenCalledOnce();
});