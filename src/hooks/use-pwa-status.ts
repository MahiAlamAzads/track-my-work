"use client";

import { useSyncExternalStore } from "react";
import {
  getPwaStatus,
  getServerPwaStatus,
  subscribePwaStatus,
} from "@/lib/pwa-status";

export function usePwaStatus() {
  return useSyncExternalStore(
    subscribePwaStatus,
    getPwaStatus,
    getServerPwaStatus,
  );
}
