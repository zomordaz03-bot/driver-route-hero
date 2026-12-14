import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { computeAuthenticatedRoute } from "./route.server";
import { routeInputSchema } from "./route-input";

const input = { waypoints: [{ lat: 31.18, lng: 31.86 }, { lat: 31.16, lng: 31.94 }] };
const bearer = "Bearer test-rider-credential-123456";
const request = (headers: HeadersInit = {}) => new Request("https://driver.example/", { headers });
const calls = vi.fn<typeof fetch>();

beforeEach(() => {
  calls.mockReset();
  vi.stubGlobal("fetch", calls);
  vi.stubEnv("MAPBOX_ACCESS_TOKEN", "test-mapbox-key");
  vi.stubEnv("MAPBOX_API_KEY", "");
  vi.stubEnv("LOVABLE_API_KEY", "");
  vi.stubEnv("GOOGLE_ROUTES_API_KEY", "test-google-key");
  vi.stubEnv("GOOGLE_API_KEY", "");
  vi.stubEnv("GOOGLE_MAPS_API_KEY", "");
  vi.stubEnv("GOOGLE_MAPS_API_KEY_1", "");
  vi.stubEnv("GOOGLE_MAPS_SERVER_KEY", "");
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe("paid route authorization", () => {
  it("uses the explicitly configured GOOGLE_API_KEY after verifying the rider", async () => {
    vi.stubEnv("GOOGLE_API_KEY", "test-explicit-google-key");
    vi.stubEnv("GOOGLE_ROUTES_API_KEY", "");
    calls.mockResolvedValueOnce(Response.json({ id: "rider" }));
    calls.mockResolvedValueOnce(Response.json({ routes: [{ distanceMeters: 2000, duration: "240s", polyline: { encodedPolyline: "_p~iF~ps|U_ulLnnqC_mqNvxq`@" } }] }));
    const result = await computeAuthenticatedRoute(request({ authorization: bearer }), input);
    expect(result).toMatchObject({ available: true, distanceKm: 2, durationMinutes: 4 });
    expect(calls).toHaveBeenCalledTimes(2);
    expect(String(calls.mock.calls[1]?.[0])).toContain("key=test-explicit-google-key");
  });

  it("denies anonymous and malformed bearer requests without any outbound call", async () => {
    for (const headers of [{}, { authorization: "Bearer fake" }]) {
      expect(await computeAuthenticatedRoute(request(headers), input)).toEqual({ available: false, reason: "unauthorized" });
    }
    expect(calls).not.toHaveBeenCalled();
  });

  it.each([401, 403, 302, 500])("blocks both paid providers when rider verification returns %s", async (status) => {
    calls.mockResolvedValue(new Response(null, { status }));
    expect(await computeAuthenticatedRoute(request({ authorization: bearer }), input)).toEqual({ available: false, reason: "unauthorized" });
    expect(calls).toHaveBeenCalledTimes(1);
    expect(calls).toHaveBeenCalledWith("https://www.aho-eg.com/api/rider/me", expect.objectContaining({ redirect: "manual" }));
  });

  it("fails closed on a forged cookie and rejected verification envelope", async () => {
    calls.mockResolvedValue(Response.json({ ok: false }));
    expect(await computeAuthenticatedRoute(request({ cookie: "session=forged" }), input)).toEqual({ available: false, reason: "unauthorized" });
    expect(calls).toHaveBeenCalledTimes(1);
  });

  it("does not spend mapping quota during a verification outage", async () => {
    calls.mockRejectedValue(new Error("offline"));
    expect(await computeAuthenticatedRoute(request({ authorization: bearer }), input)).toEqual({ available: false, reason: "unauthorized" });
    expect(calls).toHaveBeenCalledTimes(1);
  });

  it("falls back to Mapbox only after the backend verifies the rider", async () => {
    vi.stubEnv("GOOGLE_ROUTES_API_KEY", "");
    calls.mockResolvedValueOnce(Response.json({ ok: true, data: { id: "rider" } }));
    calls.mockResolvedValueOnce(Response.json({ routes: [{ distance: 1200, duration: 180, geometry: { coordinates: [[31.86, 31.18], [31.94, 31.16]] } }] }));
    const result = await computeAuthenticatedRoute(request({ authorization: bearer }), input);
    expect(result).toEqual({ available: true, points: input.waypoints, distanceKm: 1.2, durationMinutes: 3 });
    expect(calls).toHaveBeenCalledTimes(2);
    const verification = calls.mock.calls[0]?.[1];
    expect(new Headers(verification?.headers).get("authorization")).toBe(bearer);
    expect(String(calls.mock.calls[1]?.[0])).toContain("https://api.mapbox.com/directions/");
  });

  it("sends Mapbox fallback directions through the connector gateway when the connection is linked", async () => {
    vi.stubEnv("GOOGLE_ROUTES_API_KEY", "");
    vi.stubEnv("MAPBOX_ACCESS_TOKEN", "");
    vi.stubEnv("MAPBOX_API_KEY", "test-connection-key");
    vi.stubEnv("LOVABLE_API_KEY", "test-gateway-auth");
    calls.mockResolvedValueOnce(Response.json({ ok: true, data: { id: "rider" } }));
    calls.mockResolvedValueOnce(Response.json({ routes: [{ distance: 1200, duration: 180, geometry: { coordinates: [[31.86, 31.18], [31.94, 31.16]] } }] }));
    const result = await computeAuthenticatedRoute(request({ authorization: bearer }), input);
    expect(result).toEqual({ available: true, points: input.waypoints, distanceKm: 1.2, durationMinutes: 3 });
    const [url, init] = calls.mock.calls[1] ?? [];
    expect(String(url)).toContain("https://connector-gateway.lovable.dev/mapbox/directions/v5/mapbox/driving-traffic/");
    expect(String(url)).not.toContain("access_token=");
    const headers = new Headers(init?.headers);
    expect(headers.get("authorization")).toBe("Bearer test-gateway-auth");
    expect(headers.get("x-connection-api-key")).toBe("test-connection-key");
  });

  it("uses Google as the primary provider even when Mapbox is configured", async () => {
    calls.mockResolvedValueOnce(Response.json({ id: "rider" }));
    calls.mockResolvedValueOnce(Response.json({ routes: [{ distanceMeters: 2000, duration: "240s", polyline: { encodedPolyline: "_p~iF~ps|U_ulLnnqC_mqNvxq`@" } }] }));
    const result = await computeAuthenticatedRoute(request({ authorization: bearer }), input);
    expect(result.available).toBe(true);
    expect(calls).toHaveBeenCalledTimes(2);
    expect(String(calls.mock.calls[1]?.[0])).toContain("https://routes.googleapis.com/directions/");
    expect(calls.mock.calls[1]?.[1]?.method).toBe("POST");
  });
});

describe("routing input bounds", () => {
  it("prefers the owner's Google connection over the managed one", async () => {
    vi.stubEnv("GOOGLE_MAPS_API_KEY_1", "owner-key");
    vi.stubEnv("GOOGLE_MAPS_API_KEY", "managed-key");
    vi.stubEnv("LOVABLE_API_KEY", "test-gateway-auth");
    calls.mockResolvedValueOnce(Response.json({ id: "rider" }));
    calls.mockResolvedValueOnce(Response.json({ routes: [{ distanceMeters: 2000, duration: "240s", polyline: { encodedPolyline: "_p~iF~ps|U_ulLnnqC_mqNvxq`@" } }] }));
    await computeAuthenticatedRoute(request({ authorization: bearer }), input);
    expect(new Headers(calls.mock.calls[1]?.[1]?.headers).get("x-connection-api-key")).toBe("owner-key");
  });

  it("allows 2 through 25 waypoints and rejects larger requests before outbound calls", async () => {
    expect(routeInputSchema.safeParse(input).success).toBe(true);
    expect(routeInputSchema.safeParse({ waypoints: Array(25).fill(input.waypoints[0]) }).success).toBe(true);
    await expect(computeAuthenticatedRoute(request({ authorization: bearer }), { waypoints: Array(26).fill(input.waypoints[0]) })).rejects.toThrow();
    expect(calls).not.toHaveBeenCalled();
  });

  it.each([{ lat: 91, lng: 0 }, { lat: 0, lng: 181 }, { lat: NaN, lng: 0 }, { lat: 0, lng: Infinity }])("rejects invalid coordinates %j", async (point) => {
    await expect(computeAuthenticatedRoute(request({ authorization: bearer }), { waypoints: [point, input.waypoints[1]] })).rejects.toThrow();
    expect(calls).not.toHaveBeenCalled();
  });
});