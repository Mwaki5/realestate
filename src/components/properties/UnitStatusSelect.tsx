"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setUnitStatus } from "@/actions/units";
import {
  UNIT_STATUSES,
  UNIT_STATUS_LABELS,
  UNIT_STATUS_STYLES,
  isUnitStatus,
  type UnitStatus,
} from "@/lib/constants";
import { cn } from "@/lib/format";

export function UnitStatusSelect({
  unitId,
  unitNumber,
  status,
}: {
  unitId: string;
  unitNumber: string;
  status: string;
}) {
  const initial: UnitStatus = isUnitStatus(status) ? status : "VACANT";
  const [value, setValue] = useState<UnitStatus>(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  useEffect(() => {
    setValue(initial);
  }, [initial]);

  function handleChange(next: string) {
    if (!isUnitStatus(next) || next === value) return;

    const previous = value;
    setValue(next);
    setError(null);

    startTransition(async () => {
      const result = await setUnitStatus(unitId, next);
      if (result.status === "error") {
        setValue(previous);
        setError(result.message ?? "Could not update the unit status.");
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="min-w-[132px]">
      <label className="sr-only" htmlFor={`unit-status-${unitId}`}>
        Status for unit {unitNumber}
      </label>
      <select
        id={`unit-status-${unitId}`}
        value={value}
        onChange={(event) => handleChange(event.target.value)}
        disabled={pending}
        className={cn(
          "cursor-pointer rounded-full border-0 py-1 pl-2.5 pr-7 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/30 disabled:cursor-wait disabled:opacity-60",
          UNIT_STATUS_STYLES[value],
        )}
      >
        {UNIT_STATUSES.filter(
          (statusOption) =>
            statusOption !== "OCCUPIED" || value === "OCCUPIED",
        ).map((statusOption) => (
          <option key={statusOption} value={statusOption}>
            {UNIT_STATUS_LABELS[statusOption]}
          </option>
        ))}
      </select>
      {error ? (
        <p className="mt-1 max-w-[200px] text-[11px] leading-snug text-rose-600">
          {error}
        </p>
      ) : null}
    </div>
  );
}
