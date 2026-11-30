import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader, setResponseStatus } from "@tanstack/react-start/server";
import { computeAuthenticatedRoute, type ServerRouteResult } from "./route.server";
import { routeInputSchema } from "./route-input";

/**
 * Computes a driving route: Mapbox Directions first (traffic aware), then
 * Google Routes, only after verifying the live rider session. Invalid input
 * is rejected; provider/auth unavailability lets the client use the open router.
 */
export const computeRoute = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => routeInputSchema.parse(data))
  .handler(async ({ data }): Promise<ServerRouteResult> => {
    setResponseHeader("Cache-Control", "no-store");
    const result = await computeAuthenticatedRoute(getRequest(), data);
    if (!result.available && result.reason === "unauthorized") setResponseStatus(401);
    return result;
  });

