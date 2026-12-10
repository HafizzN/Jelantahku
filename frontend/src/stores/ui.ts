import { ref } from "vue";
import { defineStore } from "pinia";

export type ThemeMode = "light" | "dark";

export const useUiStore = defineStore("ui", () => {
  const saved = typeof window !== "undefined" ? localStorage.getItem("jelantahku_theme") : null;
  const theme = ref<ThemeMode>(saved === "dark" ? "dark" : "light");

  const oilSpillActive = ref(false);
  const oilSpillKey = ref(0);
  const searchQuery = ref("");
  const certTrigger = ref(0);

  let spillTimer: ReturnType<typeof setTimeout> | null = null;
  let themeSwapTimer: ReturnType<typeof setTimeout> | null = null;

  function applyTheme(mode: ThemeMode) {
    if (typeof document === "undefined") return;
    document.documentElement.classList.toggle("dark", mode === "dark");
    document.documentElement.dataset.theme = mode;
  }

  function setTheme(next: ThemeMode) {
    theme.value = next;
    if (typeof window !== "undefined") {
      localStorage.setItem("jelantahku_theme", next);
    }
    applyTheme(next);
  }

  function triggerOilSpill() {
    oilSpillKey.value += 1;
    oilSpillActive.value = true;
    if (spillTimer) clearTimeout(spillTimer);
    spillTimer = setTimeout(() => {
      oilSpillActive.value = false;
    }, 1750);
  }

  function toggleTheme() {
    const next: ThemeMode = theme.value === "dark" ? "light" : "dark";
    triggerOilSpill();
    if (themeSwapTimer) clearTimeout(themeSwapTimer);
    themeSwapTimer = setTimeout(() => {
      setTheme(next);
    }, 320);
  }

  function initTheme() {
    applyTheme(theme.value);
    if (typeof window !== "undefined" && !sessionStorage.getItem("jk_oil_intro")) {
      sessionStorage.setItem("jk_oil_intro", "1");
      triggerOilSpill();
    }
  }

  function triggerCertOrReport() {
    certTrigger.value += 1;
  }

  return {
    theme,
    oilSpillActive,
    oilSpillKey,
    searchQuery,
    certTrigger,
    initTheme,
    setTheme,
    toggleTheme,
    triggerOilSpill,
    triggerCertOrReport,
  };
});
