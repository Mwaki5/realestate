import Link from "next/link";
import { cn } from "@/lib/format";

export type ViewTab = {
  href: string;
  label: string;
  active?: boolean;
};

export function ViewTabs({
  tabs,
  label,
}: {
  tabs: ViewTab[];
  label: string;
}) {
  return (
    <nav
      aria-label={label}
      className="mb-4 flex items-center gap-6 border-b border-slate-200"
    >
      {tabs.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          aria-current={tab.active ? "page" : undefined}
          className={cn(
            "-mb-px border-b-2 px-1 pb-2.5 text-sm font-semibold transition",
            tab.active
              ? "border-slate-900 text-slate-900"
              : "border-transparent text-slate-400 hover:text-slate-700",
          )}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
