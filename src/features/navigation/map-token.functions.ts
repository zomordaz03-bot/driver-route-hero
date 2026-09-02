import { createServerFn } from "@tanstack/react-start";

/**
 * Hands the browser the Mapbox public token stored in the secure box.
 * Mapbox GL runs client-side, so the token must be delivered at runtime
 * instead of being inlined in the bundle.
 */
export const getMapToken = createServerFn({ method: "GET" }).handler(async () => {
  const token = process.env["MAPBOX_ACCESS_TOKEN"] ?? "";
  return { token };
});
