"use client";

import { useEffect } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { primaryButtonClass, secondaryButtonClass } from "@/components/ui/styles";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="card w-full max-w-lg p-8 text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600">
          <AlertTriangle className="h-6 w-6" />
        </span>
        <h1 className="mt-4 text-lg font-semibold text-slate-900">
          Something went wrong
        </h1>
        <p className="mt-1.5 text-sm text-slate-500">
          {error.message ||
            "An unexpected error occurred while loading this page."}
        </p>
        <div className="mt-6 flex items-center justify-center gap-2">
          <button type="button" onClick={reset} className={primaryButtonClass}>
            <RefreshCw className="h-4 w-4" />
            Try again
          </button>
          <a href="/" className={secondaryButtonClass}>
            Back to dashboard
          </a>
        </div>
      </div>
    </div>
  );
}
