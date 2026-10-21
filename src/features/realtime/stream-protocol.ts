import type { RealtimeEvent } from "./order-stream";

export function parseChunk(buffer: string): { events: RealtimeEvent[]; rest: string } {
  const separator = /\r?\n\r?\n/g;
  const events: RealtimeEvent[] = [];
  let start = 0;
  for (const match of buffer.matchAll(separator)) {
    const frame = buffer.slice(start, match.index);
    start = match.index + match[0].length;
    let type = "message";
    const data: string[] = [];
    for (const line of frame.split(/\r?\n/)) {
      if (line.startsWith("event:")) type = line.slice(6).trim();
      if (line.startsWith("data:")) data.push(line.slice(5).trim());
    }
    if (!data.length) continue;
    const text = data.join("\n");
    let payload: unknown = text;
    try { payload = JSON.parse(text); } catch { /* text frame */ }
    events.push({ type, payload });
  }
  return { events, rest: buffer.slice(start) };
}

/** Snapshot frames have no order id, but still invalidate the shared offer pool. */
export function isOrderPoolSignal(event: RealtimeEvent) {
  const body = event.payload && typeof event.payload === "object"
    ? event.payload as Record<string, unknown> : {};
  const name = event.type === "message" ? String(body["type"] ?? body["event"] ?? "") : event.type;
  return name === "ready" || name === "orders" || name.startsWith("order.") ||
    name.startsWith("order_") || name === "orders.updated";
}