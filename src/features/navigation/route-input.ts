import { z } from "zod";

const pointSchema = z.object({
  lat: z.number().finite().min(-90).max(90),
  lng: z.number().finite().min(-180).max(180),
});

// Both paid providers support this bounded route size.
export const routeInputSchema = z.object({
  waypoints: z.array(pointSchema).min(2).max(25),
});