import { getTokens } from "@/data/api/http";

export type RealtimeStatus = "idle" | "connecting" | "live" | "fallback";
export type RealtimeEvent = { type: string; payload: unknown };

type Listener = (event: RealtimeEvent) => void;

/**
 * v2 exposes a real change-stream SSE endpoint. The internal polling bridge
 * stays as a fallback for backends that don't serve it yet.
 */
const STREAM_URL = "/api/proxy/rider/stream";
const FALLBACK_STREAM_URL = "/api/realtime/orders";
let streamUrl = STREAM_URL;

let status: RealtimeStatus = "idle";
let refCount = 0;
let abort: AbortController | null = null;
let retry = 0;
let retryTimer: ReturnType<typeof setTimeout> | null = null;

const listeners = new Set<Listener>();
const statusListeners = new Set<() => void>();

function setStatus(next: RealtimeStatus) {
  if (status === next) return;
  status = next;
  statusListeners.forEach((fn) => fn());
}

function emit(event: RealtimeEvent) {
  listeners.forEach((fn) => fn(event));
}

export function getRealtimeStatus() {
  return status;
}

export function subscribeRealtimeStatus(fn: () => void) {
  statusListeners.add(fn);
  return () => statusListeners.delete(fn);
}

/** Parses the SSE wire format incrementally. */
function parseChunk(buffer: string) {
  const frames = buffer.split("\n\n");
  const rest = frames.pop() ?? "";
  const events: RealtimeEvent[] = [];
  for (const frame of frames) {
    let type = "message";
    const dataLines: string[] = [];
    for (const line of frame.split("\n")) {
      if (line.startsWith("event:")) type = line.slice(6).trim();
      else if (line.startsWith("data:")) dataLines.push(line.slice(5).trim());
    }
    if (dataLines.length === 0) continue;
    let payload: unknown = null;
    try {
      payload = JSON.parse(dataLines.join("\n"));
    } catch {
      payload = dataLines.join("\n");
    }
    events.push({ type, payload });
  }
  return { events, rest };
}

function scheduleReconnect() {
  if (refCount === 0) return;
  retry += 1;
  setStatus("fallback");
  const delay = Math.min(30_000, 1000 * 2 ** Math.min(retry, 4));
  retryTimer = setTimeout(() => {
    retryTimer = null;
    void connect();
  }, delay);
}

async function connect() {
  if (refCount === 0 || abort) return;
  abort = new AbortController();
  setStatus(status === "live" ? "live" : "connecting");

  try {
    const headers = new Headers({ Accept: "text/event-stream" });
    const token = getTokens()?.accessToken;
    if (token) headers.set("Authorization", `Bearer ${token}`);

    const res = await fetch(streamUrl, {
      headers,
      credentials: "include",
      signal: abort.signal,
      cache: "no-store",
    });
    if ((res.status === 404 || res.status === 501) && streamUrl === STREAM_URL) {
      streamUrl = FALLBACK_STREAM_URL;
      abort = null;
      void connect();
      return;
    }
    if (!res.ok || !res.body) throw new Error(`stream ${res.status}`);

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const { events, rest } = parseChunk(buffer);
      buffer = rest;
      for (const event of events) {
        if (event.type === "ready" || event.type === "ping" || event.type === "orders") {
          retry = 0;
          setStatus("live");
        }
        if (event.type === "unauthorized") {
          abort?.abort();
          abort = null;
          setStatus("fallback");
          return; // polling fallback takes over; auth layer handles the session
        }
        emit(event);
      }
    }
    abort = null;
    scheduleReconnect();
  } catch {
    abort = null;
    if (refCount > 0) scheduleReconnect();
  }
}

/** Opens (or joins) the shared realtime stream. Returns an unsubscribe function. */
export function subscribeRealtime(listener: Listener) {
  listeners.add(listener);
  refCount += 1;
  if (refCount === 1) void connect();

  return () => {
    listeners.delete(listener);
    refCount -= 1;
    if (refCount === 0) {
      abort?.abort();
      abort = null;
      if (retryTimer) clearTimeout(retryTimer);
      retryTimer = null;
      retry = 0;
      setStatus("idle");
    }
  };
}
