import Link from "next/link";
import { Building2 } from "lucide-react";
import { primaryButtonClass } from "@/components/ui/styles";

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="card w-full max-w-lg p-8 text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
          <Building2 className="h-6 w-6" />
        </span>
        <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-slate-400">
          404
        </p>
        <h1 className="mt-1 text-lg font-semibold text-slate-900">
          Page not found
        </h1>
        <p className="mt-1.5 text-sm text-slate-500">
          The page or record you are looking for does not exist or has been
          removed.
        </p>
        <div className="mt-6 flex items-center justify-center">
          <Link href="/" className={primaryButtonClass}>
            Back to dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
