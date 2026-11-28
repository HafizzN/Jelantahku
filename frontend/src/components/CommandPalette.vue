<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { CORE_DEMO_ROLES } from "../lib/core-roles";
import { useAuthStore } from "../stores/auth";
import {
  Search,
  LayoutDashboard,
  PlusCircle,
  Wallet,
  Gift,
  Truck,
  Store,
  Factory,
  Sliders,
  UserCircle,
  Sparkles,
  Home,
  CornerDownLeft,
  X,
} from "lucide-vue-next";

interface PaletteItem {
  id: string;
  group: "Navigasi" | "Ganti Role Demo (1 Klik)" | "Aksi Cepat";
  label: string;
  subtitle: string;
  icon: any;
  run: () => any;
}

const router = useRouter();
const auth = useAuthStore();

const isOpen = ref(false);
const query = ref("");
const activeIndex = ref(0);
const inputEl = ref<HTMLInputElement | null>(null);
const busyMsg = ref("");

function openPalette() {
  isOpen.value = true;
  query.value = "";
  activeIndex.value = 0;
  if (auth.demoAccounts.length === 0) {
    auth.fetchDemoAccounts().catch(() => {});
  }
  nextTick(() => inputEl.value?.focus());
}

function closePalette() {
  isOpen.value = false;
  busyMsg.value = "";
}

const allItems = computed<PaletteItem[]>(() => {
  const nav: PaletteItem[] = [
    { id: "home", group: "Navigasi", label: "Beranda JelantahKu", subtitle: "Landing page & simulator sirkular", icon: Home, run: () => router.push("/") },
    { id: "dash", group: "Navigasi", label: "Dashboard Penggunaan Role", subtitle: "Grafik tren, KPI, donut & radial gauges", icon: LayoutDashboard, run: () => router.push("/dashboard") },
    { id: "setor", group: "Navigasi", label: "Pesan Penjemputan Baru", subtitle: "Cek tarif wilayah & kunci slot jemput", icon: PlusCircle, run: () => router.push("/setor/baru") },
    { id: "dompet", group: "Navigasi", label: "Dompet & Voucher QR", subtitle: "Saldo rupiah, payout & kode QR", icon: Wallet, run: () => router.push("/dompet") },
    { id: "katalog", group: "Navigasi", label: "Katalog Promo UMKM", subtitle: "Tukarkan Green Points jadi voucher", icon: Gift, run: () => router.push("/katalog") },
    { id: "leaderboard", group: "Navigasi", label: "Papan Peringkat Pahlawan Sirkular", subtitle: "Top kontributor Rumah Tangga & UMKM", icon: Sparkles, run: () => router.push("/leaderboard") },
    { id: "petugas", group: "Navigasi", label: "Panel Petugas Lapangan", subtitle: "Tugas jemput & pengukuran volumetrik", icon: Truck, run: () => router.push("/petugas") },
    { id: "usaha", group: "Navigasi", label: "Panel Usaha UMKM Kuliner", subtitle: "Staf dapur & status Green Badge", icon: Store, run: () => router.push("/usaha") },
    { id: "merchant", group: "Navigasi", label: "Panel Merchant Mitra", subtitle: "Scan/validasi QR voucher kasir", icon: Store, run: () => router.push("/merchant") },
    { id: "fasilitas", group: "Navigasi", label: "Panel Fasilitas Biofuel", subtitle: "Konfirmasi batch UCO & tanda terima", icon: Factory, run: () => router.push("/fasilitas") },
    { id: "ops", group: "Navigasi", label: "Panel Operasional & Keuangan", subtitle: "Penugasan petugas, payout & CSV", icon: Sliders, run: () => router.push("/operasional") },
    { id: "akun", group: "Navigasi", label: "Profil Akun Saya", subtitle: "Ubah nama tampilan & info akun", icon: UserCircle, run: () => router.push("/akun") },
  ];

  const demos: PaletteItem[] = CORE_DEMO_ROLES.map((acc) => ({
    id: `demo-${acc.roleKey}`,
    group: "Ganti Role Demo (1 Klik)",
    label: acc.roleLabel,
    subtitle: `${acc.displayName} (${acc.email})`,
    icon: Sparkles,
    run: async () => {
      busyMsg.value = `Masuk sebagai ${acc.roleLabel}...`;
      try {
        await auth.login(acc.email, acc.password);
      } catch {
        await auth.seedDemo();
        await auth.login(acc.email, acc.password);
      }
      await router.push("/dashboard");
    },
  }));

  return [...nav, ...demos];
});

const filtered = computed(() => {
  const q = query.value.trim().toLowerCase();
  if (!q) return allItems.value.slice(0, 12);
  return allItems.value.filter(
    (item) =>
      item.label.toLowerCase().includes(q) ||
      item.subtitle.toLowerCase().includes(q) ||
      item.group.toLowerCase().includes(q)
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
    activeIndex.value =
      (activeIndex.value - 1 + Math.max(filtered.value.length, 1)) %
      Math.max(filtered.value.length, 1);
  } else if (e.key === "Enter" && filtered.value[activeIndex.value]) {
    e.preventDefault();
    executeItem(filtered.value[activeIndex.value]);
  }
}

function handleExternalOpen() {
  openPalette();
}

onMounted(() => {
  window.addEventListener("keydown", handleKeydown);
  window.addEventListener("open-command-palette", handleExternalOpen);
});

onUnmounted(() => {
  window.removeEventListener("keydown", handleKeydown);
  window.removeEventListener("open-command-palette", handleExternalOpen);
});
</script>

<template>
  <transition name="page">
    <div
      v-if="isOpen"
      class="fixed inset-0 z-[130] flex items-start justify-center bg-[#0e0f0c]/45 px-4 pt-[10vh]"
      @click.self="closePalette"
    >
      <div class="w-full max-w-xl overflow-hidden rounded-[28px] border border-[#123802]/15 bg-white shadow-2xl">
        <!-- Search Input -->
        <div class="flex items-center gap-3 border-b border-slate-200 px-5 py-4">
          <Search class="h-5 w-5 text-[#207505] shrink-0" />
          <input
            ref="inputEl"
            v-model="query"
            type="text"
            placeholder="Ketik perintah, halaman, atau nama role (mis. Petugas, Merchant, Dompet)..."
            class="w-full bg-transparent text-sm font-medium text-[#0e0f0c] outline-none placeholder:text-slate-400"
          />
          <button
            @click="closePalette"
            class="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X class="h-4 w-4" />
          </button>
        </div>

        <!-- Status Bar -->
        <div v-if="busyMsg" class="bg-[#def7cd] px-5 py-2 text-xs font-bold text-[#123802]">
          {{ busyMsg }}
        </div>

        <!-- Results -->
        <div class="max-h-[360px] overflow-y-auto p-2.5">
          <div v-if="filtered.length === 0" class="py-10 text-center text-xs text-slate-500">
            Tidak ada perintah yang cocok dengan "{{ query }}".
          </div>

          <button
            v-for="(item, idx) in filtered"
            :key="item.id"
            @mouseenter="activeIndex = idx"
            @click="executeItem(item)"
            class="flex w-full items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5 text-left transition cursor-pointer"
            :class="
              idx === activeIndex
                ? 'bg-[#123802] text-white'
                : 'text-[#0e0f0c] hover:bg-[#f4fcf0]'
            "
          >
            <div class="flex items-center gap-3 min-w-0">
              <div
                class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                :class="idx === activeIndex ? 'bg-[#82eb34] text-[#123802]' : 'bg-[#def7cd] text-[#123802]'"
              >
                <component :is="item.icon" class="h-4 w-4" />
              </div>
              <div class="min-w-0">
                <div class="truncate text-xs font-extrabold">{{ item.label }}</div>
                <div
                  class="truncate text-[11px]"
                  :class="idx === activeIndex ? 'text-[#def7cd]/85' : 'text-slate-500'"
                >
                  {{ item.subtitle }}
                </div>
              </div>
            </div>
            <div class="flex items-center gap-2 shrink-0">
              <span
                class="rounded-full px-2 py-0.5 text-[10px] font-bold"
                :class="idx === activeIndex ? 'bg-white/15 text-[#82eb34]' : 'bg-slate-100 text-slate-500'"
              >
                {{ item.group === "Navigasi" ? "Halaman" : "Role Demo" }}
              </span>
              <CornerDownLeft v-if="idx === activeIndex" class="h-3.5 w-3.5 text-[#82eb34]" />
            </div>
          </button>
        </div>

        <!-- Footer Hints -->
        <div class="flex items-center justify-between border-t border-slate-100 bg-[#f8fdf5] px-5 py-2.5 text-[11px] text-slate-500">
          <div class="flex items-center gap-3">
            <span><kbd class="rounded border border-slate-300 bg-white px-1.5 py-0.5 font-mono text-[10px]">↑↓</kbd> pilih</span>
            <span><kbd class="rounded border border-slate-300 bg-white px-1.5 py-0.5 font-mono text-[10px]">Enter</kbd> buka</span>
            <span><kbd class="rounded border border-slate-300 bg-white px-1.5 py-0.5 font-mono text-[10px]">Esc</kbd> tutup</span>
          </div>
          <span class="font-bold text-[#123802]">JelantahKu Quick Command</span>
        </div>
      </div>
    </div>
  </transition>
</template>
