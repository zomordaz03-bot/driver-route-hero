import { useEffect, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { listDocuments } from "@/data/api/rider-api";
import { notificationService } from "@/features/notifications/notification-service";
import { isDemoMode } from "@/features/demo/demo-account";
import { useSession } from "@/features/session/session-context";
import { localStore } from "@/lib/storage";
import type { RiderDocument, RiderDocumentStatus, RiderDocumentType } from "@/data/types";
import { dataSource, queryKeys } from "@/data";
import { DRIVER_REVIEW_NOTICE } from "@/features/session/driver-review-policy";

const SNAPSHOT_KEY = "aho.verification.snapshot";

const DOC_AR: Record<RiderDocumentType, string> = {
  national_id_front: "البطاقة الشخصية (الوجه)",
  national_id_back: "البطاقة الشخصية (الظهر)",
  driving_license: "رخصة القيادة",
  vehicle_license: "رخصة المركبة",
  drug_test: "تحليل المخدرات",
  criminal_record: "الفيش الجنائي",
  selfie: "الصورة الشخصية",
};

type Snapshot = Partial<Record<RiderDocumentType, RiderDocumentStatus>> & {
  __account?: "approved" | "other";
};

function messageFor(doc: RiderDocument): { title: string; body: string } | null {
  const name = DOC_AR[doc.type] ?? doc.type;
  if (doc.status === "approved") {
    return { title: "تم قبول مستند", body: `${name}: تمت الموافقة عليه ✅` };
  }
  if (doc.status === "rejected") {
    return {
      title: "تم رفض مستند",
      body: `${name}: ${doc.rejectionReason ?? "غير مطابق للمواصفات"} — من فضلك ارفعه من جديد.`,
    };
  }
  if (doc.status === "pending") {
    return { title: "مستند قيد المراجعة", body: `${name}: ${DRIVER_REVIEW_NOTICE}` };
  }
  return null;
}

/**
 * Watches the rider's verification state and raises an in-app + system
 * notification on every transition (approved / rejected with reason /
 * under review / account activated).
 */
export function useVerificationAlerts() {
  const { driver, updateDriver } = useSession();
  const qc = useQueryClient();
  const first = useRef(true);

  const enabled = Boolean(driver) && !isDemoMode();
  const profile = useQuery({
    queryKey: [...queryKeys.profile, driver?.id],
    queryFn: () => dataSource.driver.getProfile(),
    enabled,
    refetchInterval: 30_000,
  });
  useEffect(() => {
    if (profile.data && profile.data.id === driver?.id) updateDriver(profile.data);
  }, [profile.data, driver?.id, updateDriver]);
  const { data } = useQuery({
    queryKey: ["rider", "documents"],
    queryFn: listDocuments,
    enabled,
    refetchInterval: driver?.documentsVerified ? 5 * 60_000 : 60_000,
    staleTime: 30_000,
  });

  useEffect(() => {
    if (!data) return;
    const snapshotKey = `${SNAPSHOT_KEY}.${driver?.id ?? "none"}`;
    const previous = localStore.get<Snapshot>(snapshotKey) ?? {};
    const next: Snapshot = {};
    const changes: { title: string; body: string }[] = [];

    for (const doc of data) {
      next[doc.type] = doc.status;
      if (previous[doc.type] === doc.status) continue;
      // Silence the very first sync so a fresh install doesn't spam the rider.
      if (previous[doc.type] === undefined && first.current) continue;
      const message = messageFor(doc);
      if (message) changes.push(message);
    }

    const allApproved = driver?.documentsVerified === true;
    next.__account = allApproved ? "approved" : "other";
    if (allApproved && previous.__account !== "approved" && !first.current) {
      changes.length = 0;
      changes.push({
        title: "تم تفعيل حسابك 🎉",
        body: "تمت الموافقة على كل مستنداتك، تقدر تشتغل وتستقبل الطلبات دلوقتي.",
      });
      // Document review does not itself authorize activation; the profile
      // endpoint remains authoritative for account approval.
    }

    localStore.set(snapshotKey, next);
    first.current = false;

    for (const change of changes) {
      void notificationService.notify({
        title: change.title,
        body: change.body,
        deepLink: "/verification",
        tag: `verification-${change.title}`,
      });
    }
    if (changes.length > 0) void qc.invalidateQueries({ queryKey: ["notifications"] });
  }, [data, driver, qc]);
}
