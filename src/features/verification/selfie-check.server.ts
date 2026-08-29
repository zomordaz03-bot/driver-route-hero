/**
 * Server-side selfie authenticity check.
 *
 * The rider app captures 2-3 live frames (neutral + a challenge pose) and asks
 * a vision model whether they show one real, live human face — rejecting
 * photos-of-photos, screen recaptures, printed IDs, masks, avatars and
 * AI-generated faces. The check runs on the server so the verdict cannot be
 * tampered with from the device.
 */

export type SelfieVerdict = {
  ok: boolean;
  /** 0..1 confidence that the capture is a genuine live selfie. */
  confidence: number;
  /** Machine-readable rejection reason. */
  reason:
    | "ok"
    | "no_face"
    | "multiple_faces"
    | "spoof_screen"
    | "spoof_print"
    | "not_human"
    | "poor_quality"
    | "face_mismatch"
    | "challenge_failed"
    | "unavailable"
    | "error";
  /** Arabic message shown to the rider. */
  messageAr: string;
  messageEn: string;
};

const REASON_COPY: Record<SelfieVerdict["reason"], [string, string]> = {
  ok: ["تم التحقق من الصورة بنجاح", "Selfie verified"],
  no_face: ["لم نتعرف على وجه واضح، وجّه الكاميرا لوجهك في إضاءة جيدة", "No clear face detected"],
  multiple_faces: ["لازم يكون في شخص واحد فقط في الصورة", "Only one person must appear"],
  spoof_screen: [
    "الصورة ملتقطة من شاشة أو صورة أخرى. لازم تصوير مباشر من الكاميرا",
    "Screen recapture detected — capture live from the camera",
  ],
  spoof_print: [
    "الصورة تبدو لصورة مطبوعة أو بطاقة، لازم تصوير مباشر لوجهك",
    "Printed photo detected — capture your live face",
  ],
  not_human: ["الصورة مش لشخص حقيقي، حاول مرة أخرى", "Image is not a real person"],
  poor_quality: [
    "الصورة غير واضحة (إضاءة أو حركة). حاول في مكان مضاء وثبّت الكاميرا",
    "Image too blurry or dark — try again",
  ],
  face_mismatch: [
    "الوجه اختلف بين اللقطات، لازم نفس الشخص في كل الخطوات",
    "Different faces across frames",
  ],
  challenge_failed: [
    "لم يتم تنفيذ الحركة المطلوبة بشكل صحيح، حاول مرة أخرى",
    "The requested pose was not detected",
  ],
  unavailable: [
    "خدمة التحقق غير متاحة حاليًا، حاول بعد قليل",
    "Verification service unavailable right now",
  ],
  error: ["حصل خطأ أثناء التحقق، حاول مرة أخرى", "Verification failed, please retry"],
};

function verdict(reason: SelfieVerdict["reason"], confidence: number): SelfieVerdict {
  const [ar, en] = REASON_COPY[reason];
  return { ok: reason === "ok", confidence, reason, messageAr: ar, messageEn: en };
}

type ChatResponse = {
  choices?: { message?: { content?: string } }[];
};

const SYSTEM_PROMPT = `You are a strict identity-verification (liveness / presentation-attack detection) engine for a delivery-rider onboarding flow.
You receive 2 or 3 frames captured seconds apart from the same front camera session.
Frame 1: neutral face. Later frames: the rider was asked to perform a pose challenge (turn head / smile / blink).

Reject aggressively. Approve ONLY when ALL are true:
- exactly one real, living human face fills a reasonable part of the frame
- it is a direct camera capture of a physical person, NOT a photo of a screen, monitor, phone, printed photo, ID card, poster, mask, doll, statue, drawing or AI-generated/rendered face
- no moire patterns, screen bezels, glare bands, paper edges, pixel grids or heavy beauty/face filters
- the same person appears in every frame
- the requested pose change is visible between frames (frames must not be identical)
- image is sharp and lit well enough to identify the face

Respond with ONLY minified JSON:
{"ok":boolean,"confidence":number,"reason":"ok|no_face|multiple_faces|spoof_screen|spoof_print|not_human|poor_quality|face_mismatch|challenge_failed"}
confidence is 0..1 for the decision. No prose, no markdown.`;

export async function checkSelfie(
  frames: string[],
  challenge: string,
): Promise<SelfieVerdict> {
  const key = process.env["LOVABLE_API_KEY"];
  if (!key) return verdict("unavailable", 0);
  if (frames.length === 0) return verdict("no_face", 0);

  const content: Record<string, unknown>[] = [
    {
      type: "text",
      text: `Challenge requested from the rider on the later frame(s): "${challenge}". Frames are ordered by capture time. Decide now.`,
    },
    ...frames.map((url) => ({ type: "image_url", image_url: { url } })),
  ];

  try {
    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: "google/gemini-3.7-flash",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content },
        ],
      }),
    });

    if (response.status === 429 || response.status >= 500) return verdict("unavailable", 0);
    if (!response.ok) return verdict("error", 0);

    const data = (await response.json()) as ChatResponse;
    const raw = data.choices?.[0]?.message?.content ?? "";
    const json = raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1);
    const parsed = JSON.parse(json) as {
      ok?: boolean;
      confidence?: number;
      reason?: SelfieVerdict["reason"];
    };

    const confidence = Math.max(0, Math.min(1, Number(parsed.confidence ?? 0)));
    const reason = parsed.reason ?? (parsed.ok ? "ok" : "error");
    // A low-confidence "ok" is treated as a failure: onboarding fraud is costly.
    if (parsed.ok && confidence >= 0.7) return verdict("ok", confidence);
    if (parsed.ok) return verdict("poor_quality", confidence);
    return verdict(reason === "ok" ? "error" : reason, confidence);
  } catch {
    return verdict("error", 0);
  }
}
