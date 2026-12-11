export const PAGE_SIZE = 25;

export function parsePage(value: string | string[] | undefined) {
  if (typeof value !== "string") return 1;

  const parsed = Number.parseInt(value, 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : 1;
}