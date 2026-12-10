"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import type { ActionState } from "@/lib/action-state";

/**
 * Refreshes server-rendered data once an action reports success.
 *
 * Every page is rendered dynamically, so a router refresh is enough to pull the
 * updated rows. Actions intentionally do not call `revalidatePath`: the pages
 * are uncached, and the refresh keeps the update close to the form that caused
 * it.
 */
export function useSuccessRefresh(
  status: ActionState["status"],
  onSuccess?: () => void,
): void {
  const router = useRouter();
  const callback = useRef(onSuccess);
  callback.current = onSuccess;
  const handled = useRef(false);

  useEffect(() => {
    if (status !== "success" || handled.current) return;
    handled.current = true;
    router.refresh();
    callback.current?.();
  }, [status, router]);
}
