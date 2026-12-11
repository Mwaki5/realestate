import Link from "next/link";
import { cn } from "@/lib/format";
import { PAGE_SIZE } from "@/lib/pagination";
import { secondaryButtonClass } from "@/components/ui/styles";

export function Pagination({
  pathname,
  page,
  pageCount,
  total,
  query = {},
}: {
  pathname: string;
  page: number;
  pageCount: number;
  total: number;
  query?: Record<string, string>;
}) {
  if (pageCount <= 1) return null;

  function pageHref(targetPage: number) {
    const params = new URLSearchParams(query);
    if (targetPage > 1) params.set("page", String(targetPage));
    else params.delete("page");
    return `${pathname}?${params.toString()}`;
  }

  const firstItem = (page - 1) * PAGE_SIZE + 1;
  const lastItem = Math.min(page * PAGE_SIZE, total);

  return (
    <nav
      aria-label="Pagination"
      className="flex flex-col gap-3 border-t border-slate-100 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="text-xs text-slate-500">
        Showing {firstItem}–{lastItem} of {total}
      </p>
      <div className="flex items-center gap-2">
        <Link
          href={pageHref(page - 1)}
          aria-disabled={page <= 1}
          className={cn(
            secondaryButtonClass,
            "px-3 py-1.5 text-xs",
            page <= 1 && "pointer-events-none opacity-50",
          )}
        >
          Previous
        </Link>
        <span className="min-w-20 text-center text-xs text-slate-500">
          Page {page} of {pageCount}
        </span>
        <Link
          href={pageHref(page + 1)}
          aria-disabled={page >= pageCount}
          className={cn(
            secondaryButtonClass,
            "px-3 py-1.5 text-xs",
            page >= pageCount && "pointer-events-none opacity-50",
          )}
        >
          Next
        </Link>
      </div>
    </nav>
  );
}