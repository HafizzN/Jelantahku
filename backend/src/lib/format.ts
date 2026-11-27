// Helper murni (aman dipakai di server maupun client component).

export function uuid(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

/** "BRI-1234567890" -> "BRI-******7890". Nomor asli tidak boleh tampil/tercatat. */
export function maskDestination(dest: string): string {
  const cleaned = dest.trim();
  if (cleaned.length <= 4) return "****";
  const [provider, ...rest] = cleaned.split(/[-:\s]+/);
  if (rest.length) {
    const acct = rest.join("");
    return `${provider}-${"*".repeat(Math.max(4, acct.length - 4))}${acct.slice(-4)}`;
  }
  return `${"*".repeat(cleaned.length - 4)}${cleaned.slice(-4)}`;
}

export const rupiah = (n: number) => `Rp${Number(n).toLocaleString("id-ID")}`;
export const liter = (n: number, d = 3) => `${Number(n).toFixed(d)} L`;
export const dateTime = (v: string | Date) =>
  new Date(v).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });
export const dateOnly = (v: string | Date) =>
  new Date(v).toLocaleDateString("id-ID", { dateStyle: "medium" });
