import { getPreferences } from "./preferences";

/** Bounded alert so a missed offer never rings forever and drains the battery. */
export const RING_DURATION_MS = 20_000;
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

/** Loud repeating tone plus strong vibration for up to 20 seconds. */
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