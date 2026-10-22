/**
 * Presentation-attack heuristics that run before the AI verdict.
 *
 * Everything here is device-side signal collection: camera provenance, frame
 * uniqueness (perceptual hashing) and a per-session fingerprint log. The
 * signals travel with the capture so the server can reject replays, virtual
 * cameras and re-used images without trusting a single AI opinion.
 */

import { localStore } from "@/lib/storage";

export type CaptureFrameMeta = {
  /** 64-bit average hash rendered as 16 hex chars. */
  hash: string;
  /** Exact SHA-256 capture digest; average hashes are advisory, not proof of replay. */
  digest?: string;
  /** ms since the capture session started. */
  at: number;
  /** Mean luminance 0..255 — a static photo barely moves between frames. */
  luma: number;
};

export type CaptureFingerprint = {
  sessionId: string;
  startedAt: string;
  durationMs: number;
  challenge: string;
  frames: CaptureFrameMeta[];
  camera: {
    label: string;
    facingMode: string | null;
    displaySurface: string | null;
    frameRate: number | null;
    width: number | null;
    height: number | null;
    deviceId: string | null;
  };
  device: {
    ua: string;
    platform: string;
    screen: string;
    pixelRatio: number;
    timezone: string;
    languages: string;
    touch: boolean;
  };
  /** Local flags raised on the device; the server re-checks the hard ones. */
  flags: string[];
};

const HASH_LOG_KEY = "aho.selfie.hashLog";
const HASH_LOG_MAX = 40;
const VIRTUAL_CAMERA_HINTS = [
  "obs",
  "virtual",
  "manycam",
  "droidcam",
  "epoccam",
  "iriun",
  "snap camera",
  "screen",
  "capture card",
  "xsplit",
  "e2esoft",
  "vcam",
];

/** Average-hash of an image data URL: robust to scaling, sensitive to content. */
export async function hashDataUrl(dataUrl: string): Promise<{ hash: string; luma: number; digest: string }> {
  const digestBytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(dataUrl));
  const digest = [...new Uint8Array(digestBytes)].map((value) => value.toString(16).padStart(2, "0")).join("");
  const image = await loadImage(dataUrl);
  const canvas = document.createElement("canvas");
  canvas.width = 8;
  canvas.height = 8;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return { hash: "", luma: 0, digest };
  ctx.drawImage(image, 0, 0, 8, 8);
  const { data } = ctx.getImageData(0, 0, 8, 8);
  const grays: number[] = [];
  for (let i = 0; i < data.length; i += 4) {
    grays.push(0.299 * (data[i] ?? 0) + 0.587 * (data[i + 1] ?? 0) + 0.114 * (data[i + 2] ?? 0));
  }
  const mean = grays.reduce((sum, g) => sum + g, 0) / grays.length;
  let bits = "";
  for (const g of grays) bits += g > mean ? "1" : "0";
  let hash = "";
  for (let i = 0; i < 64; i += 4) hash += parseInt(bits.slice(i, i + 4), 2).toString(16);
  return { hash, luma: Math.round(mean), digest };
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("image decode failed"));
    image.src = src;
  });
}

export function hammingDistance(a: string, b: string): number {
  if (!a || !b || a.length !== b.length) return 64;
  let distance = 0;
  for (let i = 0; i < a.length; i += 1) {
    const xor = parseInt(a[i] ?? "0", 16) ^ parseInt(b[i] ?? "0", 16);
    distance += (xor.toString(2).match(/1/g) ?? []).length;
  }
  return distance;
}

/** Camera + device provenance for the active stream. */
export function describeStream(stream: MediaStream | null): CaptureFingerprint["camera"] &
  Record<string, unknown> {
  const track = stream?.getVideoTracks()[0] ?? null;
  const settings = (track?.getSettings?.() ?? {}) as MediaTrackSettings & {
    displaySurface?: string;
  };
  return {
    label: track?.label ?? "",
    facingMode: (settings.facingMode as string | undefined) ?? null,
    displaySurface: settings.displaySurface ?? null,
    frameRate: settings.frameRate ?? null,
    width: settings.width ?? null,
    height: settings.height ?? null,
    deviceId: settings.deviceId ?? null,
  };
}

export function describeDevice(): CaptureFingerprint["device"] {
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
  return {
    ua: navigator.userAgent.slice(0, 300),
    platform: nav.userAgentData?.platform ?? navigator.platform ?? "",
    screen: `${window.screen.width}x${window.screen.height}`,
    pixelRatio: window.devicePixelRatio ?? 1,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone ?? "",
    languages: navigator.languages?.join(",") ?? navigator.language,
    touch: navigator.maxTouchPoints > 0,
  };
}

/** Hard local checks. Any flag returned here blocks the capture server-side. */
export function evaluateFlags(fingerprint: Omit<CaptureFingerprint, "flags">): string[] {
  const flags: string[] = [];
  const label = fingerprint.camera.label.toLowerCase();

  if (fingerprint.camera.displaySurface) flags.push("screen_share_source");
  if (VIRTUAL_CAMERA_HINTS.some((hint) => label.includes(hint))) flags.push("virtual_camera");
  if (fingerprint.camera.facingMode && fingerprint.camera.facingMode !== "user") {
    flags.push("not_front_camera");
  }
  if (fingerprint.camera.frameRate !== null && fingerprint.camera.frameRate < 5) {
    flags.push("low_frame_rate");
  }

  const [first, ...rest] = fingerprint.frames;
  if (first) {
    for (const frame of rest) {
      // Two frames captured seconds apart can never be pixel-identical for a
      // living face; a static photo held to the lens is.
      if (first.digest && first.digest === frame.digest) flags.push("static_frames");
      if (Math.abs(first.luma - frame.luma) < 1) flags.push("no_luma_change");
    }
  }

  if (fingerprint.durationMs < 1200) flags.push("too_fast");

  const seen = readHashLog();
  for (const frame of fingerprint.frames) {
    if (frame.digest && seen.some((entry) => entry.sessionId !== fingerprint.sessionId && entry.digest === frame.digest)) {
      flags.push("reused_image");
      break;
    }
  }

  return [...new Set(flags)];
}

type HashLogEntry = { hash: string; digest?: string; at: string; sessionId: string };

export function readHashLog(): HashLogEntry[] {
  return localStore.get<HashLogEntry[]>(HASH_LOG_KEY) ?? [];
}

/** Records the session's hashes so the same image cannot be replayed later. */
export function appendHashLog(fingerprint: CaptureFingerprint) {
  const entries: HashLogEntry[] = [
    ...fingerprint.frames.map((frame) => ({
      hash: frame.hash,
      ...(frame.digest ? { digest: frame.digest } : {}),
      at: new Date().toISOString(),
      sessionId: fingerprint.sessionId,
    })),
    ...readHashLog(),
  ].slice(0, HASH_LOG_MAX);
  localStore.set(HASH_LOG_KEY, entries);
}

export function newSessionId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `sess_${Date.now()}_${Math.random().toString(16).slice(2)}`;
}
