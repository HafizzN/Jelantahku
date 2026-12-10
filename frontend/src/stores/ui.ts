import { ref } from "vue";
import { defineStore } from "pinia";
import { oilSplashAt, playOilSpill } from "../lib/oilSpill";

export type ThemeMode = "light" | "dark";

export { oilSplashAt };

/** Centre of the clicked element (or pointer position) for anchoring the spill. */
function originOf(ev?: MouseEvent): [number, number] | undefined {
  if (!ev) return undefined;
  const rect = (ev.currentTarget as HTMLElement | null)?.getBoundingClientRect?.();
  if (rect) return [rect.left + rect.width / 2, rect.top + rect.height / 2];
  if (ev.clientX || ev.clientY) return [ev.clientX, ev.clientY];
  return undefined;
}

export const useUiStore = defineStore("ui", () => {
  const saved = typeof window !== "undefined" ? localStorage.getItem("jelantahku_theme") : null;
  const theme = ref<ThemeMode>(saved === "dark" ? "dark" : "light");

  const searchQuery = ref("");
  const certTrigger = ref(0);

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

  /** Decorative full-screen oil spill (oil button, successful login/deposit). */
  function triggerOilSpill(ev?: MouseEvent) {
    const o = originOf(ev);
    playOilSpill(o?.[0], o?.[1]);
  }

  /** Light <-> dark: oil spills from the button, theme swaps under the oil, then it drains away. */
  function toggleTheme(ev?: MouseEvent) {
    const next: ThemeMode = theme.value === "dark" ? "light" : "dark";
    const o = originOf(ev);
    playOilSpill(o?.[0], o?.[1], () => setTheme(next));
  }

  function initTheme() {
    applyTheme(theme.value);
  }

  function triggerCertOrReport() {
    certTrigger.value += 1;
  }

  return {
    theme,
    searchQuery,
    certTrigger,
    initTheme,
    setTheme,
    toggleTheme,
    triggerOilSpill,
    triggerCertOrReport,
  };
});
