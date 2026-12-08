import { createServerFn } from "@tanstack/react-start";
import { browserMapToken } from "@/components/map/map-performance";

/**
 * Hands the browser the Mapbox public token stored in the secure box.
 * Mapbox GL runs client-side, so the token must be delivered at runtime
 * instead of being inlined in the bundle.
 *
 * Only a public (pk./tk.) token is ever returned: a secret token handed to
 * the browser would be extractable by anyone using the app.
 */
export const getMapToken = createServerFn({ method: "GET" }).handler(async () => {
  const token = browserMapToken(
    process.env["MAPBOX_PUBLIC_TOKEN"] ?? process.env["MAPBOX_ACCESS_TOKEN"] ?? "",
  );
  return { token };
});
