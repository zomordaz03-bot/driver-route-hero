import { useEffect } from "react";
import { toast } from "sonner";
import type { Driver } from "@/data/types";
import { pushNotification } from "@/data/notification-center";
import { localStore } from "@/lib/storage";
import { savedLocale } from "@/i18n/locale-policy";
import { useSession } from "./session-context";

/** A rating at or above this is celebrated. */
export const EXCELLENT_RATING = 4.8;
const KEY = "driver.rating.seen";

type Seen = { driverId: string; rating: number; count: number | null };

/**
 * Decides whether the profile just received a new excellent rating. The first
 * reading only records a baseline, so signing in never fires a notice.
 */
export function ratingNotice(previous: Seen | null, driver: Pick<Driver, "id" | "rating" | "rated" | "ratingCount">): { notify: boolean; seen: Seen | null } {
  if (driver.rated !== true) return { notify: false, seen: previous?.driverId === driver.id ? previous : null };
  const seen: Seen = { driverId: driver.id, rating: driver.rating, count: driver.ratingCount ?? null };
  if (!previous || previous.driverId !== driver.id) return { notify: false, seen };
  const newReview = seen.count !== null && previous.count !== null ? seen.count > previous.count : seen.rating > previous.rating;
  // A new review that kept or raised an excellent average, never one that lowered it.
  return { notify: newReview && seen.rating >= EXCELLENT_RATING && seen.rating >= previous.rating, seen };
}

/** Mounted once in the signed-in layout; the profile is already polled there. */
export function useRatingNotice() {
  const { driver } = useSession();
  const id = driver?.id;
  const rating = driver?.rating;
  const rated = driver?.rated;
  const count = driver?.ratingCount;

  useEffect(() => {
    if (!id || typeof rating !== "number") return;
    const { notify, seen } = ratingNotice(localStore.get<Seen>(KEY), { id, rating, rated, ratingCount: count });
    if (seen) localStore.set(KEY, seen);
    if (!notify) return;
    const ar = savedLocale() === "ar";
    const title = ar ? "تقييم ممتاز ⭐" : "Excellent rating ⭐";
    const body = ar ? `عميل قيّمك تقييم عالي. تقييمك دلوقتي ${rating.toFixed(1)} — كمّل كده!` : `A customer rated you highly. Your rating is now ${rating.toFixed(1)} — keep it up!`;
    toast.success(title, { description: body, duration: 6000 });
    pushNotification({ id: `rating-${id}-${count ?? rating.toFixed(2)}`, title, body, category: "system", deepLink: "/profile" });
  }, [id, rating, rated, count]);
}
