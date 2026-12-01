<script setup lang="ts">
import { computed } from "vue";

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

const ICON_MAP: Record<string, string> = {
  // Direct icon names
  "canned-food": "/icons/canned-food.png",
  donation: "/icons/donation.png",
  economy: "/icons/economy.png",
  environment: "/icons/environment.png",
  event: "/icons/event.png",
  gift: "/icons/gift.png",
  groceries: "/icons/groceries.png",
  "old-people": "/icons/old-people.png",
  refugees: "/icons/refugees.png",
  water: "/icons/water.png",
  cancel: "/icons/icons8-cancel-188.png",
  info: "/icons/icons8-info-188.png",
  user: "/icons/icons8-male-user-188.png",
  search: "/icons/icons8-search-188.png",
  chat: "/icons/icons8-speech-bubble-188.png",

  // Semantic aliases used across KPIs, dashboards & views
  droplets: "/icons/water.png",
  gallons: "/icons/water.png",
  wallet: "/icons/economy.png",
  landmark: "/icons/economy.png",
  receipt: "/icons/economy.png",
  "trending-up": "/icons/economy.png",
  leaf: "/icons/environment.png",
  flame: "/icons/environment.png",
  factory: "/icons/environment.png",
  "flask-conical": "/icons/environment.png",
  trees: "/icons/environment.png",
  sparkles: "/icons/gift.png",
  "qr-code": "/icons/gift.png",
  award: "/icons/gift.png",
  trophy: "/icons/gift.png",
  store: "/icons/groceries.png",
  culinary: "/icons/canned-food.png",
  plus: "/icons/donation.png",
  package: "/icons/donation.png",
  "check-circle": "/icons/donation.png",
  "shield-check": "/icons/donation.png",
  clock: "/icons/event.png",
  "clipboard-list": "/icons/event.png",
  sliders: "/icons/event.png",
  gauge: "/icons/event.png",
  home: "/icons/old-people.png",
  household: "/icons/old-people.png",
  users: "/icons/refugees.png",
  truck: "/icons/refugees.png",
};

const src = computed(() => ICON_MAP[props.name] || "/icons/environment.png");
</script>

<template>
  <img
    :src="src"
    :alt="alt || name"
    :width="size"
    :height="size"
    class="inline-block shrink-0 object-contain select-none"
    :style="{ width: `${size}px`, height: `${size}px` }"
    loading="lazy"
  />
</template>
