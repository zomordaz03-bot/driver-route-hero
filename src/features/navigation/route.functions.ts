import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { computeGoogleRoute, type ServerRouteResult } from "./route.server";

const pointSchema = z.object({ lat: z.number(), lng: z.number() });

/**
 * Computes a driving route through Google Routes when a key/connection exists.
 * Never throws: an absent key simply returns `{ available: false }` so the
 * client can silently fall back to the open routing service.
 */
export const computeRoute = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => z.object({ waypoints: z.array(pointSchema).min(2) }).parse(data))
  .handler(async ({ data }): Promise<ServerRouteResult> => computeGoogleRoute(data.waypoints));
