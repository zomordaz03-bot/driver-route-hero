import { useEffect, useReducer } from "react";
import { subscribeRemoteConfig } from "@/data/remote-config";
import { subscribeCompensation, getCompensation, salaryBreakdown } from "@/data/compensation-mode";
export function useDriverConfig() {
  const [, refresh] = useReducer(v => v + 1, 0);
  useEffect(() => { const a = subscribeRemoteConfig(refresh); const b = subscribeCompensation(refresh); return () => { a(); b(); }; }, []);
  return { compensation: getCompensation(), salary: salaryBreakdown() };
}