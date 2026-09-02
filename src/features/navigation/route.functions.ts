import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { computeGoogleRoute, computeMapboxRoute, type ServerRouteResult } from "./route.server";

const pointSchema = z.object({ lat: z.number(), lng: z.number() });

/**
 * Computes a driving route: Mapbox Directions first (traffic aware), then
 * Google Routes. Never throws: with no provider configured it returns
 * `{ available: false }` so the client falls back to the open router.
 */
export const computeRoute = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => z.object({ waypoints: z.array(pointSchema).min(2) }).parse(data))
  .handler(async ({ data }): Promise<ServerRouteResult> => {
    const mapbox = await computeMapboxRoute(data.waypoints);
    if (mapbox.available) return mapbox;
    return computeGoogleRoute(data.waypoints);
  });

