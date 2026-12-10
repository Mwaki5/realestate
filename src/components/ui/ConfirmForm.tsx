"use client";

import { useActionState } from "react";
import { Loader2 } from "lucide-react";
import { initialActionState, type ActionState } from "@/lib/action-state";
import { cn } from "@/lib/format";
import { useSuccessRefresh } from "@/components/ui/useSuccessRefresh";

/**
 * Small form wrapper for destructive or stateful actions (delete, terminate).
 * Errors are shown inline instead of crashing the page.
 */
export function ConfirmForm({
  action,
  fields,
  confirmMessage,
  children,
  className,
  pendingLabel = "Working…",
  align = "end",
}: {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
  fields: Record<string, string>;
  confirmMessage: string;
  children: React.ReactNode;
  className?: string;
  pendingLabel?: string;
  align?: "start" | "end";
}) {
  const [state, formAction, pending] = useActionState(
    action,
    initialActionState,
  );

  useSuccessRefresh(state.status);

  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        if (!window.confirm(confirmMessage)) event.preventDefault();
      }}
      className={cn(
        "inline-flex flex-col gap-1",
        align === "end" ? "items-end" : "items-start",
      )}
    >
      {Object.entries(fields).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <button type="submit" disabled={pending} className={className}>
        {pending ? (
          <>
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            {pendingLabel}
          </>
        ) : (
          children
        )}
      </button>
      {state.status === "error" && state.message ? (
        <p
          role="alert"
          className={cn(
            "max-w-[240px] text-xs leading-snug text-rose-600",
            align === "end" ? "text-right" : "text-left",
          )}
        >
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
