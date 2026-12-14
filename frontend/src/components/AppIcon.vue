<script setup lang="ts">
import { computed } from "vue";
import {
  Droplets,
  Wallet,
  Leaf,
  Gift,
  ShoppingBag,
  UtensilsCrossed,
  CalendarClock,
  Home,
  Users,
  Truck,
  MessageSquareText,
  Search,
  UserRound,
  Info,
  X,
  HandHeart,
  Award,
  Factory,
  Sliders,
  QrCode,
  TrendingUp,
} from "lucide-vue-next";

const props = withDefaults(
  defineProps<{
    name: string;
    size?: number;
    alt?: string;
  }>(),
  {
    size: 24,
    alt: "",
  }
);

type Tone = "gold" | "teal" | "jungle" | "sage" | "rose";

// Ikon peran bergambar (lingkaran hijau tua). Nama lama tetap dipetakan agar semua halaman ikut berganti.
const IMG: Record<string, string> = {
  home: "/icons/household.webp",
  household: "/icons/household.webp",
  "old-people": "/icons/household.webp",
  umkm: "/icons/umkm.webp",
  "canned-food": "/icons/umkm.webp",
  culinary: "/icons/umkm.webp",
  store: "/icons/store.webp",
  groceries: "/icons/store.webp",
  courier: "/icons/courier.webp",
  truck: "/icons/courier.webp",
  refugees: "/icons/courier.webp",
  admin: "/icons/admin.webp",
  wallet: "/icons/wallet.webp",
  economy: "/icons/wallet.webp",
  clipboard: "/icons/clipboard.webp",
};

const CONFIG: Record<string, { comp: any; tone: Tone }> = {
  // Oil & Liquid
  water: { comp: Droplets, tone: "teal" },
  droplets: { comp: Droplets, tone: "gold" },
  gallons: { comp: Droplets, tone: "teal" },

  // Deposits & Contribution
  donation: { comp: HandHeart, tone: "gold" },
  plus: { comp: HandHeart, tone: "gold" },
  package: { comp: Factory, tone: "jungle" },
  "check-circle": { comp: Award, tone: "teal" },
  "shield-check": { comp: Award, tone: "jungle" },

  // Economy & Wallet
  economy: { comp: Wallet, tone: "gold" },
  wallet: { comp: Wallet, tone: "gold" },
  landmark: { comp: Wallet, tone: "jungle" },
  receipt: { comp: TrendingUp, tone: "teal" },
  "trending-up": { comp: TrendingUp, tone: "teal" },

  // Environment & Biofuel
  environment: { comp: Leaf, tone: "jungle" },
  leaf: { comp: Leaf, tone: "jungle" },
  trees: { comp: Leaf, tone: "jungle" },
  flame: { comp: Factory, tone: "gold" },
  factory: { comp: Factory, tone: "jungle" },
  "flask-conical": { comp: Leaf, tone: "teal" },

  // Rewards, Vouchers & Leaderboard
  gift: { comp: Gift, tone: "gold" },
  sparkles: { comp: Award, tone: "gold" },
  "qr-code": { comp: QrCode, tone: "jungle" },
  award: { comp: Award, tone: "gold" },
  trophy: { comp: Award, tone: "gold" },

  // UMKM & Culinary
  groceries: { comp: ShoppingBag, tone: "teal" },
  store: { comp: ShoppingBag, tone: "teal" },
  "canned-food": { comp: UtensilsCrossed, tone: "gold" },
  culinary: { comp: UtensilsCrossed, tone: "gold" },

  // Events, Schedules & Ops
  event: { comp: CalendarClock, tone: "teal" },
  clock: { comp: CalendarClock, tone: "gold" },
  "clipboard-list": { comp: Sliders, tone: "jungle" },
  sliders: { comp: Sliders, tone: "jungle" },
  gauge: { comp: TrendingUp, tone: "teal" },

  // People & Roles
  "old-people": { comp: Home, tone: "jungle" },
  home: { comp: Home, tone: "jungle" },
  household: { comp: Home, tone: "jungle" },
  refugees: { comp: Users, tone: "teal" },
  users: { comp: Users, tone: "teal" },
  truck: { comp: Truck, tone: "teal" },

  // System UI
  chat: { comp: MessageSquareText, tone: "gold" },
  search: { comp: Search, tone: "jungle" },
  user: { comp: UserRound, tone: "jungle" },
  info: { comp: Info, tone: "teal" },
  cancel: { comp: X, tone: "rose" },
};

const img = computed(() => IMG[props.name]);
const entry = computed(() => CONFIG[props.name] || { comp: Leaf, tone: "jungle" as Tone });

const toneClass = computed(() => {
  switch (entry.value.tone) {
    case "gold":
      return "bg-gradient-to-br from-[#FEF3C7] to-[#FDE68A] text-[#B45309] ring-1 ring-[#F59E0B]/35";
    case "teal":
      return "bg-gradient-to-br from-[#E3F4F1] to-[#8FC0A9]/45 text-[#225E5A] ring-1 ring-[#68B0AB]/40";
    case "rose":
      return "bg-rose-100 text-rose-700 ring-1 ring-rose-300/60";
    case "jungle":
    default:
      return "bg-gradient-to-br from-[#FAF3DD] to-[#C8D5B9]/75 text-[#213C2B] ring-1 ring-[#4A7C59]/30";
  }
});

const iconPx = computed(() => Math.max(12, Math.round(props.size * 0.58)));
</script>

<template>
  <img
    v-if="img"
    :src="img"
    :alt="alt"
    :title="alt || undefined"
    :width="size"
    :height="size"
    class="inline-block shrink-0 select-none rounded-full"
    :style="{ width: `${size}px`, height: `${size}px` }"
    draggable="false"
  />
  <span
    v-else
    class="inline-flex shrink-0 items-center justify-center rounded-xl shadow-2xs select-none"
    :class="toneClass"
    :style="{ width: `${size}px`, height: `${size}px` }"
    :title="alt || name"
  >
    <component
      :is="entry.comp"
      :style="{ width: `${iconPx}px`, height: `${iconPx}px` }"
      :stroke-width="2.2"
    />
  </span>
</template>
