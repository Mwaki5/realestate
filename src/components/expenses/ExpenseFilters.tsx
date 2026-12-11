"use client";

import Link from "next/link";
import { cn } from "@/lib/format";
import { inputClass, secondaryButtonClass } from "@/components/ui/styles";

export function ExpenseFilters({
  months,
  properties,
  month,
  propertyId,
  showLedger,
}: {
  months: { value: string; label: string }[];
  properties: { value: string; label: string }[];
  month: string;
  propertyId: string;
  showLedger?: boolean;
}) {
  return (
    <form
      action="/expenses"
      method="get"
      className="flex flex-col gap-3 sm:flex-row sm:items-end"
    >
      {showLedger ? <input type="hidden" name="ledger" value="1" /> : null}
      <div className="w-full sm:w-52">
        <label
          htmlFor="expense-month-filter"
          className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
        >
          Month
        </label>
        <select
          id="expense-month-filter"
          name="month"
          defaultValue={month}
          onChange={(event) => event.currentTarget.form?.requestSubmit()}
          className={cn(inputClass, "mt-1")}
        >
          {months.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      <div className="w-full sm:w-64">
        <label
          htmlFor="expense-property-filter"
          className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
        >
          Property
        </label>
        <select
          id="expense-property-filter"
          name="property"
          defaultValue={propertyId}
          onChange={(event) => event.currentTarget.form?.requestSubmit()}
          className={cn(inputClass, "mt-1")}
        >
          <option value="all">All properties</option>
          {properties.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-center gap-2 pb-0.5">
        <button type="submit" className={secondaryButtonClass}>
          Apply
        </button>
        <Link
          href="/expenses"
          className="whitespace-nowrap px-1 text-xs font-semibold text-slate-500 hover:text-slate-700"
        >
          Reset
        </Link>
      </div>
    </form>
  );
}
