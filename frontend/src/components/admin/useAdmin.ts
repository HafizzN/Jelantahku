import { ref } from "vue";
import { apiFetch } from "../../lib/api";
import { useToastStore } from "../../stores/toast";

/** Memuat data satu tab Admin dan menjalankan aksi dengan toast + muat ulang. */
export function useAdminData<T>(path: () => string) {
  const toast = useToastStore();
  const data = ref<T | null>(null);
  const loading = ref(false);
  const error = ref("");
  const busy = ref(false);

  async function load() {
    loading.value = true;
    error.value = "";
    try {
      data.value = await apiFetch<T>(path());
    } catch (e: any) {
      error.value = e?.message || "Gagal memuat data";
    } finally {
      loading.value = false;
    }
  }

  async function run(fn: () => Promise<unknown>, success: string) {
    if (busy.value) return false;
    busy.value = true;
    try {
      await fn();
      toast.show(success);
      await load();
      return true;
    } catch (e: any) {
      toast.show("Gagal", { detail: e?.message || "Aksi gagal", variant: "warning", duration: 5000 });
      return false;
    } finally {
      busy.value = false;
    }
  }

  return { data, loading, error, busy, load, run };
}

export function send(path: string, method: string, body?: unknown) {
  return apiFetch(path, { method, body: body === undefined ? undefined : JSON.stringify(body) });
}

/** Tanggal kalender WIB (YYYY-MM-DD), digeser `offsetDays` hari. */
export function tanggalWib(offsetDays = 0) {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  return d.toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
}

export const rupiah = (n: unknown) => `Rp ${Math.round(Number(n) || 0).toLocaleString("id-ID")}`;
export const angka = (n: unknown, d = 0) =>
  (Number(n) || 0).toLocaleString("id-ID", { minimumFractionDigits: d, maximumFractionDigits: d });
export const tanggal = (s: unknown) =>
  s ? new Date(String(s)).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" }) : "-";

export const STATUS_LABEL: Record<string, string> = {
  requested: "Dipesan",
  assigned: "Ditugaskan",
  en_route: "Dalam perjalanan",
  awaiting_approval: "Menunggu persetujuan",
  credited: "Terkredit",
  cancelled: "Dibatalkan",
  failed: "Gagal",
  rejected: "Ditolak",
  held: "Ditahan",
  processing: "Diproses",
  review: "Ditinjau",
  paid: "Dibayar",
  issued: "Terbit",
  used: "Terpakai",
  expired: "Kedaluwarsa",
  open: "Terbuka",
};
