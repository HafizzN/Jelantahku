<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { useAuthStore } from "../stores/auth";
import AppIcon from "./AppIcon.vue";
import { CornerDownLeft } from "lucide-vue-next";

interface PaletteItem {
  id: string;
  label: string;
  subtitle: string;
  iconName: string;
  run: () => any;
}

const router = useRouter();
const auth = useAuthStore();

const isOpen = ref(false);
const query = ref("");
const activeIndex = ref(0);
const inputEl = ref<HTMLInputElement | null>(null);

function openPalette() {
  isOpen.value = true;
  query.value = "";
  activeIndex.value = 0;
  nextTick(() => inputEl.value?.focus());
}

function closePalette() {
  isOpen.value = false;
}

const allItems = computed<PaletteItem[]>(() => {
  const base: PaletteItem[] = [
    { id: "home", label: "Beranda JelantahKu", subtitle: "Halaman utama & simulator insentif", iconName: "home", run: () => router.push("/") },
    { id: "katalog", label: "Katalog Promo UMKM", subtitle: "Tukarkan Green Points jadi voucher QR", iconName: "groceries", run: () => router.push("/katalog") },
    { id: "leaderboard", label: "Papan Peringkat Pahlawan Sirkular", subtitle: "Top kontributor Rumah Tangga & UMKM", iconName: "gift", run: () => router.push("/leaderboard") },
  ];

  if (!auth.isAuthenticated) {
    base.push({ id: "login", label: "Masuk / Daftar Akun", subtitle: "Akses dashboard, dompet & penjemputan", iconName: "user", run: () => router.push("/masuk") });
    return base;
  }

  const authed: PaletteItem[] = [
    { id: "dash", label: "Dashboard Saya", subtitle: "Grafik tren, KPI & aktivitas terkini", iconName: "event", run: () => router.push("/dashboard") },
    { id: "setor", label: "Pesan Penjemputan Baru", subtitle: "Cek tarif wilayah & kunci slot jemput", iconName: "donation", run: () => router.push("/setor/baru") },
    { id: "dompet", label: "Dompet & Voucher QR", subtitle: "Saldo rupiah, payout & kode QR", iconName: "economy", run: () => router.push("/dompet") },
  ];

  if (auth.actor?.culinary_donor_id) {
    authed.push({ id: "usaha", label: "Panel Usaha UMKM Kuliner", subtitle: "Staf dapur & status Green Badge", iconName: "canned-food", run: () => router.push("/usaha") });
  }
  if (auth.hasRole("operator", "collector") || auth.hasRole("operator", "ops")) {
    authed.push({ id: "petugas", label: "Panel Petugas Lapangan", subtitle: "Tugas jemput & pengukuran volumetrik", iconName: "refugees", run: () => router.push("/petugas") });
  }
  if (auth.hasRole("merchant")) {
    authed.push({ id: "merchant", label: "Panel Merchant Mitra", subtitle: "Validasi QR voucher di kasir", iconName: "groceries", run: () => router.push("/merchant") });
  }
  if (auth.hasRole("processor") || auth.hasRole("operator", "ops")) {
    authed.push({ id: "fasilitas", label: "Panel Fasilitas Biofuel", subtitle: "Konfirmasi batch UCO & tanda terima", iconName: "environment", run: () => router.push("/fasilitas") });
  }
  if (auth.hasRole("operator", "ops") || auth.hasRole("operator", "finance") || auth.hasRole("operator", "reviewer")) {
    authed.push({ id: "ops", label: "Panel Operasional & Keuangan", subtitle: "Penugasan petugas, payout & laporan CSV", iconName: "event", run: () => router.push("/operasional") });
  }
  authed.push({ id: "akun", label: "Profil Akun Saya", subtitle: "Ubah nama tampilan & info akun", iconName: "user", run: () => router.push("/akun") });

  return [...authed, ...base];
});

const filtered = computed(() => {
  const q = query.value.trim().toLowerCase();
  if (!q) return allItems.value;
  return allItems.value.filter(
    (item) => item.label.toLowerCase().includes(q) || item.subtitle.toLowerCase().includes(q)
  );
});

watch(filtered, () => {
  activeIndex.value = 0;
});

async function executeItem(item: PaletteItem) {
  await item.run();
  closePalette();
}

function handleKeydown(e: KeyboardEvent) {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    if (isOpen.value) closePalette();
    else openPalette();
    return;
  }
  if (!isOpen.value) return;

  if (e.key === "Escape") {
    e.preventDefault();
    closePalette();
  } else if (e.key === "ArrowDown") {
    e.preventDefault();
    activeIndex.value = (activeIndex.value + 1) % Math.max(filtered.value.length, 1);
  } else if (e.key === "ArrowUp") {
    e.preventDefault();
    activeIndex.value = (activeIndex.value - 1 + Math.max(filtered.value.length, 1)) % Math.max(filtered.value.length, 1);
  } else if (e.key === "Enter" && filtered.value[activeIndex.value]) {
    e.preventDefault();
    executeItem(filtered.value[activeIndex.value]);
  }
}

onMounted(() => {
  window.addEventListener("keydown", handleKeydown);
  window.addEventListener("open-command-palette", openPalette);
});

onUnmounted(() => {
  window.removeEventListener("keydown", handleKeydown);
  window.removeEventListener("open-command-palette", openPalette);
});
</script>

<template>
  <transition name="page">
    <div
      v-if="isOpen"
      class="fixed inset-0 z-[130] flex items-start justify-center bg-[#1E3526]/45 px-4 pt-[10vh]"
      @click.self="closePalette"
    >
      <div class="w-full max-w-xl overflow-hidden rounded-[28px] border border-[var(--jk-line-strong)] bg-[var(--jk-tile-solid)] shadow-2xl">
        <div class="flex items-center gap-3 border-b border-[var(--jk-line)] px-5 py-4">
          <AppIcon name="search" :size="20" />
          <input
            ref="inputEl"
            v-model="query"
            type="text"
            placeholder="Cari halaman atau menu cepat (mis. Dompet, Setor, Katalog)..."
            class="w-full bg-transparent text-sm font-medium text-[var(--jk-ink)] outline-none placeholder:text-[var(--jk-ink-3)]"
          />
          <button @click="closePalette" class="rounded-full p-1 hover:bg-[var(--jk-tile-soft)] cursor-pointer">
            <AppIcon name="cancel" :size="18" />
          </button>
        </div>

        <div class="max-h-[360px] overflow-y-auto p-2.5">
          <div v-if="filtered.length === 0" class="py-10 text-center text-xs text-slate-500">
            Tidak ada menu yang cocok dengan "{{ query }}".
          </div>

          <button
            v-for="(item, idx) in filtered"
            :key="item.id"
            @mouseenter="activeIndex = idx"
            @click="executeItem(item)"
            class="flex w-full items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5 text-left transition cursor-pointer"
            :class="idx === activeIndex ? 'bg-[#1E3526] text-white' : 'text-[var(--jk-ink)] hover:bg-[var(--jk-tile-soft)]'"
          >
            <div class="flex items-center gap-3 min-w-0">
              <div
                class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white"
              >
                <AppIcon :name="item.iconName" :size="22" />
              </div>
              <div class="min-w-0">
                <div class="truncate text-xs font-extrabold">{{ item.label }}</div>
                <div class="truncate text-[11px]" :class="idx === activeIndex ? 'text-[#C8D5B9]/85' : 'text-slate-500'">
                  {{ item.subtitle }}
                </div>
              </div>
            </div>
            <CornerDownLeft v-if="idx === activeIndex" class="h-3.5 w-3.5 shrink-0 text-[#68B0AB]" />
          </button>
        </div>

        <div class="flex items-center justify-between border-t border-[var(--jk-line)] bg-[var(--jk-tile-soft)] px-5 py-2.5 text-[11px] text-[var(--jk-ink-3)]">
          <div class="flex items-center gap-3">
            <span><kbd class="rounded border border-[var(--jk-line-strong)] bg-[var(--jk-tile-solid)] px-1.5 py-0.5 font-mono text-[10px]">↑↓</kbd> pilih</span>
            <span><kbd class="rounded border border-[var(--jk-line-strong)] bg-[var(--jk-tile-solid)] px-1.5 py-0.5 font-mono text-[10px]">Enter</kbd> buka</span>
            <span><kbd class="rounded border border-[var(--jk-line-strong)] bg-[var(--jk-tile-solid)] px-1.5 py-0.5 font-mono text-[10px]">Esc</kbd> tutup</span>
          </div>
          <span class="font-bold text-[var(--jk-ink)]">JelantahKu Quick Command</span>
        </div>
      </div>
    </div>
  </transition>
</template>
