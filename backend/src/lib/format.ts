// Helper murni (aman dipakai di server maupun client component).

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
