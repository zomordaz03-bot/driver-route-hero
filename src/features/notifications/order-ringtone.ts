import { getPreferences } from "./preferences";

/** Rings for the offer countdown; bounded so a missed offer never rings forever. */
export const RING_DURATION_MS = 30_000;
const MIN_RING_MS = 5_000;
const MAX_RING_MS = 45_000;

/** Rings until the soonest offer deadline, or 30 seconds when the server sends none. */
export function ringDurationFor(deadlines: readonly (string | undefined)[], now = Date.now()): number {
  const remaining = deadlines
    .map((value) => (value ? Date.parse(value) - now : Number.NaN))
    .filter((value) => Number.isFinite(value) && value > 0);
  if (remaining.length === 0) return RING_DURATION_MS;
  return Math.min(MAX_RING_MS, Math.max(MIN_RING_MS, Math.min(...remaining)));
}
export const VIBRATION_PATTERN = [700, 300, 700, 300, 700, 1200];

let context: AudioContext | null = null;
let stopTimer: ReturnType<typeof setTimeout> | null = null;
let beepTimer: ReturnType<typeof setInterval> | null = null;
let vibrateTimer: ReturnType<typeof setInterval> | null = null;

function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  context ??= new Ctor();
  return context;
}

/** Browsers allow sound only after a tap; unlock once on the first touch. */
export function unlockOrderRingtone() {
  const ctx = audio();
  if (ctx?.state === "suspended") void ctx.resume().catch(() => undefined);
}

function beep(ctx: AudioContext) {
  const now = ctx.currentTime;
  for (const [offset, freq] of [[0, 1046], [0.22, 1318], [0.44, 1568]] as const) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "square";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, now + offset);
    gain.gain.exponentialRampToValueAtTime(0.9, now + offset + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.2);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now + offset);
    osc.stop(now + offset + 0.21);
  }
}

export function isOrderRinging() {
  return stopTimer !== null;
}

export function stopOrderRingtone() {
  if (stopTimer) clearTimeout(stopTimer);
  if (beepTimer) clearInterval(beepTimer);
  if (vibrateTimer) clearInterval(vibrateTimer);
  stopTimer = beepTimer = vibrateTimer = null;
  try { navigator.vibrate?.(0); } catch { /* unsupported */ }
}

/** Loud repeating tone plus strong vibration until the driver answers or the countdown ends. */
export function startOrderRingtone(durationMs = RING_DURATION_MS) {
  if (typeof window === "undefined") return;
  stopOrderRingtone();
  const prefs = getPreferences();
  if (!prefs.order_new || (!prefs.sound && !prefs.vibrate)) return;
  if (prefs.sound) {
    const ctx = audio();
    if (ctx) {
      unlockOrderRingtone();
      beep(ctx);
      beepTimer = setInterval(() => beep(ctx), 1200);
    }
  }
  if (prefs.vibrate) {
    const total = VIBRATION_PATTERN.reduce((sum, value) => sum + value, 0);
    const vibrate = () => { try { navigator.vibrate?.(VIBRATION_PATTERN); } catch { /* unsupported */ } };
    vibrate();
    vibrateTimer = setInterval(vibrate, total);
  }
  stopTimer = setTimeout(stopOrderRingtone, durationMs);
}