<script setup lang="ts">
import { ref, watch, onMounted } from "vue";

const props = withDefaults(
  defineProps<{
    value: number;
    decimals?: number;
    prefix?: string;
    suffix?: string;
    duration?: number;
  }>(),
  {
    decimals: 0,
    prefix: "",
    suffix: "",
    duration: 900,
  }
);

const display = ref(0);
let rafId = 0;

function animateTo(target: number) {
  cancelAnimationFrame(rafId);
  const start = display.value;
  const startTime = performance.now();
  const dur = props.duration;

  function step(now: number) {
    const progress = Math.min(1, (now - startTime) / dur);
    const eased = 1 - Math.pow(1 - progress, 3);
    display.value = start + (target - start) * eased;
    if (progress < 1) {
      rafId = requestAnimationFrame(step);
    } else {
      display.value = target;
    }
  }
  rafId = requestAnimationFrame(step);
}

onMounted(() => animateTo(props.value));
watch(() => props.value, (val) => animateTo(val));

function formatted() {
  const num = Number(display.value || 0);
  return num.toLocaleString("id-ID", {
    minimumFractionDigits: props.decimals,
    maximumFractionDigits: props.decimals,
  });
}
</script>

<template>
  <span class="tabular-nums">{{ prefix }}{{ formatted() }}{{ suffix }}</span>
</template>
