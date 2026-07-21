"use client";

import { useEffect } from "react";
import { setPwaStatus } from "@/lib/pwa-status";
import { useToastStore } from "@/store/toast-store";

interface CacheWarmResult {
  ok: boolean;
  error?: string;
}

function warmOfflineCache(worker: ServiceWorker): Promise<CacheWarmResult> {
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    const timeout = window.setTimeout(() => {
      channel.port1.close();
      resolve({ ok: false, error: "Offline preparation timed out." });
    }, 20_000);

    channel.port1.onmessage = (event: MessageEvent<CacheWarmResult>) => {
      window.clearTimeout(timeout);
      channel.port1.close();
      resolve(event.data);
    };

    worker.postMessage({ type: "WARM_OFFLINE_CACHE" }, [channel.port2]);
  });
}

function waitForActivation(worker: ServiceWorker): Promise<void> {
  if (worker.state === "activated") return Promise.resolve();
  if (worker.state === "redundant") {
    return Promise.reject(new Error("The offline worker became redundant."));
  }

  return new Promise((resolve, reject) => {
    const timeout = window.setTimeout(() => {
      worker.removeEventListener("statechange", handleStateChange);
      reject(new Error("The offline worker did not activate in time."));
    }, 20_000);

    function handleStateChange() {
      if (worker.state === "activated") {
        window.clearTimeout(timeout);
        worker.removeEventListener("statechange", handleStateChange);
        resolve();
      } else if (worker.state === "redundant") {
        window.clearTimeout(timeout);
        worker.removeEventListener("statechange", handleStateChange);
        reject(new Error("The offline worker became redundant."));
      }
    }

    worker.addEventListener("statechange", handleStateChange);
  });
}

async function getActiveWorker(registration: ServiceWorkerRegistration) {
  const pendingWorker = registration.installing ?? registration.waiting;

  if (pendingWorker) {
    if (pendingWorker.state === "installed") {
      pendingWorker.postMessage({ type: "SKIP_WAITING" });
    }
    await waitForActivation(pendingWorker);
  }

  const readyRegistration = await navigator.serviceWorker.ready;
  const activeWorker = registration.active ?? readyRegistration.active;
  if (!activeWorker) throw new Error("No active offline worker is available.");
  return activeWorker;
}

async function clearDevelopmentWorkers() {
  const registrations = await navigator.serviceWorker.getRegistrations();
  await Promise.all(registrations.map((registration) => registration.unregister()));

  const cacheKeys = await caches.keys();
  await Promise.all(
    cacheKeys
      .filter((key) => key.startsWith("focuslog-"))
      .map((key) => caches.delete(key)),
  );
  localStorage.removeItem("focuslog-offline-ready");
}

export function PwaRegister() {
  const showToast = useToastStore((state) => state.show);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) {
      setPwaStatus({
        status: "unsupported",
        message: "This browser does not support offline installation.",
      });
      return;
    }

    if (process.env.NODE_ENV !== "production") {
      setPwaStatus({
        status: "development",
        message: "Offline caching is disabled in development. Run npm run pwa.",
      });
      void clearDevelopmentWorkers().catch(() => undefined);
      return;
    }

    let cancelled = false;

    async function register() {
      setPwaStatus({ status: "preparing", message: "Preparing offline access…" });

      try {
        const registration = await navigator.serviceWorker.register("/sw.js", {
          scope: "/",
          updateViaCache: "none",
        });

        await registration.update();
        const activeWorker = await getActiveWorker(registration);
        const result = await warmOfflineCache(activeWorker);

        if (!result.ok) throw new Error(result.error || "Offline cache preparation failed.");
        if (cancelled) return;

        localStorage.setItem("focuslog-offline-ready", "1");
        setPwaStatus({
          status: "ready",
          message: "App shell and routes are cached for offline launch.",
        });
      } catch (error) {
        if (cancelled) return;
        localStorage.removeItem("focuslog-offline-ready");
        const message = error instanceof Error ? error.message : "Offline setup failed.";
        setPwaStatus({ status: "error", message });
        showToast({
          title: "Offline setup failed",
          description: message,
          variant: "error",
        });
      }
    }

    void register();
    return () => {
      cancelled = true;
    };
  }, [showToast]);

  return null;
}
