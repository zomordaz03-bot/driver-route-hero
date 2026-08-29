import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { checkSelfie, type SelfieVerdict } from "./selfie-check.server";

const dataUrl = z
  .string()
  .max(4_000_000)
  .refine((value) => /^data:image\/(jpeg|png|webp);base64,/.test(value), "invalid image");

/** Verifies a live selfie capture. Never throws: it always returns a verdict. */
export const verifySelfie = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) =>
    z
      .object({
        frames: z.array(dataUrl).min(2).max(3),
        challenge: z.string().max(120),
      })
      .parse(data),
  )
  .handler(async ({ data }): Promise<SelfieVerdict> => checkSelfie(data.frames, data.challenge));
