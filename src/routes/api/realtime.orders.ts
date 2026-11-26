import { createFileRoute } from "@tanstack/react-router";

/**
 * Server-Sent Events bridge for rider orders.
 *
 * The shared AHO backend has no realtime channel yet, so the edge server holds a
 * single upstream watcher per connected rider and pushes a message only when the
 * payload actually changes. The client keeps one open stream instead of every
 * screen polling on its own timer.
 */
const UPSTREAM = "https://www.aho-eg.com/api";
const TICK_MS = 4000;
const HEARTBEAT_MS = 25_000;
const MAX_STREAM_MS = 10 * 60 * 1000; // recycle the connection so edge runtimes stay happy

function forwardHeaders(request: Request) {
  const headers = new Headers({ Accept: "application/json" });
  for (const key of ["cookie", "authorization"]) {
    const value = request.headers.get(key);
    if (value) headers.set(key, value);
  }
  return headers;
}

async function fetchJson(path: string, headers: Headers, signal: AbortSignal) {
  const res = await fetch(`${UPSTREAM}${path}`, { headers, signal, redirect: "manual" });
  if (!res.ok) return { error: res.status } as const;
  const body = await res.json().catch(() => null);
  return { body } as const;
}

async function handle({ request }: { request: Request }) {
  const headers = forwardHeaders(request);
  // Only signed-in riders may open the stream: verify the credential upstream first.
  if (!headers.has("authorization") && !headers.has("cookie")) {
    return new Response("Unauthorized", { status: 401 });
  }
  const me = await fetch(`${UPSTREAM}/rider/me`, { headers, redirect: "manual" }).catch(() => null);
  if (!me || !me.ok) return new Response("Unauthorized", { status: 401 });
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const controllerAbort = new AbortController();
      let closed = false;
      const startedAt = Date.now();
      let lastSnapshot = "";
      let lastBeat = 0;

      const send = (event: string, data: unknown) => {
        if (closed) return;
        controller.enqueue(
          encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`),
        );
      };

      const close = () => {
        if (closed) return;
        closed = true;
        controllerAbort.abort();
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      };

      request.signal.addEventListener("abort", close);
      send("ready", { at: Date.now(), intervalMs: TICK_MS });

      while (!closed) {
        const result = await fetchJson("/rider/orders", headers, controllerAbort.signal).catch(
          () => ({ error: 0 }) as const,
        );

        if ("error" in result) {
          if (result.error === 401 || result.error === 403) {
            send("unauthorized", { status: result.error });
            close();
            break;
          }
          send("upstream-error", { status: result.error });
        } else {
          const snapshot = JSON.stringify(result.body ?? null);
          if (snapshot !== lastSnapshot) {
            lastSnapshot = snapshot;
            send("orders", { at: Date.now() });
          }
        }

        if (Date.now() - lastBeat > HEARTBEAT_MS) {
          lastBeat = Date.now();
          send("ping", { at: lastBeat });
        }
        if (Date.now() - startedAt > MAX_STREAM_MS) {
          send("reconnect", { reason: "max-age" });
          close();
          break;
        }

        await new Promise((resolve) => setTimeout(resolve, TICK_MS));
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}

export const Route = createFileRoute("/api/realtime/orders")({
  server: { handlers: { GET: handle } },
});
