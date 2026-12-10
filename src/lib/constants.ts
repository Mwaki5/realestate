export const APP_NAME = "Rently";

export const UNIT_STATUSES = ["VACANT", "OCCUPIED", "MAINTENANCE"] as const;
export type UnitStatus = (typeof UNIT_STATUSES)[number];

export const UNIT_TYPES = [
  "Studio",
  "1BR",
  "2BR",
  "3BR",
  "4BR",
  "Penthouse",
  "Commercial",
] as const;

export const PAYMENT_METHODS = ["CASH", "BANK_TRANSFER", "MOBILE_MONEY"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const UNIT_STATUS_LABELS: Record<UnitStatus, string> = {
  VACANT: "Vacant",
  OCCUPIED: "Occupied",
  MAINTENANCE: "Maintenance",
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  CASH: "Cash",
  BANK_TRANSFER: "Bank transfer",
  MOBILE_MONEY: "Mobile money",
};

export const UNIT_STATUS_STYLES: Record<UnitStatus, string> = {
  VACANT:
    "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20",
  OCCUPIED: "bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-600/20",
  MAINTENANCE:
    "bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-600/20",
};

export const PAYMENT_METHOD_STYLES: Record<PaymentMethod, string> = {
  CASH: "bg-slate-100 text-slate-700 ring-1 ring-inset ring-slate-500/20",
  BANK_TRANSFER: "bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-600/20",
  MOBILE_MONEY: "bg-teal-50 text-teal-700 ring-1 ring-inset ring-teal-600/20",
};

export function isUnitStatus(value: string): value is UnitStatus {
  return (UNIT_STATUSES as readonly string[]).includes(value);
}

export function isPaymentMethod(value: string): value is PaymentMethod {
  return (PAYMENT_METHODS as readonly string[]).includes(value);
}
