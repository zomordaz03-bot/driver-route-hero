import { describe, expect, it } from "vitest";
import { evaluateFlags, type CaptureFingerprint } from "./anti-spoof";

const fingerprint = (): Omit<CaptureFingerprint, "flags"> => ({
  sessionId: "live", startedAt: "2026-10-22T00:00:00Z", durationMs: 10000,
  challenge: "turn_right_then_left",
  frames: ["a", "b", "c"].map((digest, index) => ({ hash: "0000000000000000", digest, at: index * 3000, luma: 80 })),
  camera: { label: "Front camera", facingMode: "user", displaySurface: null, frameRate: 30, width: 720, height: 720, deviceId: "front" },
  device: { ua: "Android", platform: "Android", screen: "390x844", pixelRatio: 2, timezone: "Africa/Cairo", languages: "ar", touch: true },
});

describe("live capture evidence", () => {
  it("does not classify similar low-resolution hashes as replay", () => {
    const flags = evaluateFlags(fingerprint());
    expect(flags).not.toContain("static_frames");
    expect(flags).not.toContain("reused_image");
  });
  it("rejects exact repeated captures", () => {
    const input = fingerprint();
    input.frames = input.frames.map((frame) => ({ ...frame, digest: "same" }));
    expect(evaluateFlags(input)).toContain("static_frames");
  });
  it("retains virtual-camera rejection", () => {
    const input = fingerprint();
    input.camera.label = "OBS virtual camera";
    expect(evaluateFlags(input)).toContain("virtual_camera");
  });
});