import { AlertCircle } from "lucide-react";
import type { ActionState } from "@/lib/action-state";

export function FormAlert({ state }: { state: ActionState }) {
  if (state.status !== "error" || !state.message) return null;

  return (
    <div
      role="alert"
      aria-live="polite"
      className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-700"
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{state.message}</span>
    </div>
  );
}
