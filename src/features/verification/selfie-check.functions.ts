import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { checkSelfie, type SelfieVerdict } from "./selfie-check.server";

const dataUrl = z
  .string()
  .max(4_000_000)
  .refine((value) => /^data:image\/(jpeg|png|webp);base64,/.test(value), "invalid image");

const fingerprintSchema = z.object({
  sessionId: z.string().max(80),
  startedAt: z.string().max(40),
  durationMs: z.number().nonnegative(),
  challenge: z.string().max(60),
  frames: z
    .array(
      z.object({
        hash: z.string().max(32),
        digest: z.string().regex(/^[a-f0-9]{64}$/).optional(),
        at: z.number().nonnegative(),
        luma: z.number(),
      }),
    )
    .max(6),
  camera: z.object({
    label: z.string().max(200),
    facingMode: z.string().max(40).nullable(),
    displaySurface: z.string().max(40).nullable(),
    frameRate: z.number().nullable(),
    width: z.number().nullable(),
    height: z.number().nullable(),
    deviceId: z.string().max(200).nullable(),
  }),
  device: z.object({
    ua: z.string().max(300),
    platform: z.string().max(80),
    screen: z.string().max(40),
    pixelRatio: z.number(),
    timezone: z.string().max(60),
    languages: z.string().max(120),
    touch: z.boolean(),
  }),
  flags: z.array(z.string().max(40)).max(20),
});

/** Verifies a live selfie capture. Never throws: it always returns a verdict. */
export const verifySelfie = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) =>
    z
      .object({
        frames: z.array(dataUrl).min(2).max(4),
        challenge: z.string().max(160),
        fingerprint: fingerprintSchema,
        references: z.array(dataUrl).max(3).optional(),
      })
      .parse(data),
  )
  .handler(
    async ({ data }): Promise<SelfieVerdict> =>
      checkSelfie(data.frames, data.challenge, data.fingerprint, data.references ?? []),
  );
