import { useEffect, useReducer } from "react";
import { getDeliveryCoverage } from "@/data/delivery-coverage";
import { subscribeRemoteConfig } from "@/data/remote-config";
export function useDeliveryCoverage() {
  const [, update] = useReducer(v => v + 1, 0);
  useEffect(() => { const unsubscribe = subscribeRemoteConfig(update); const timer = window.setInterval(update, 15_000); return () => { unsubscribe(); window.clearInterval(timer); }; }, []);
  return getDeliveryCoverage();
}