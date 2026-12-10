export function fieldValue(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}
