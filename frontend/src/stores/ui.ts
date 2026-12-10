import { ref } from "vue";
import { defineStore } from "pinia";

export type ThemeMode = "light" | "dark";

const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Amber oil splash puddle & outward droplets anchored at (x, y) — ported from jelantahku-next */
export function oilSplashAt(x: number, y: number, opts: { drops?: number; size?: number } = {}) {
  if (typeof document === "undefined" || prefersReducedMotion()) return;
  const drops = opts.drops ?? 12;
  const size = opts.size ?? 1.15;

  const root = document.createElement("div");
  root.className = "spill-fx";
  root.style.left = `${x}px`;
  root.style.top = `${y}px`;

  const puddle = document.createElement("span");
  puddle.className = "spill-puddle";
  puddle.style.setProperty("--s", String(size));
  root.appendChild(puddle);

  for (let i = 0; i < drops; i++) {
    const a = (i / drops) * Math.PI * 2 + Math.random() * 0.5;
    const d = (50 + Math.random() * 75) * size;
    const dot = document.createElement("i");
    dot.className = "spill-drop";
    dot.style.setProperty("--dx", `${(Math.cos(a) * d).toFixed(1)}px`);
    dot.style.setProperty("--dy", `${(Math.sin(a) * d).toFixed(1)}px`);
    dot.style.setProperty("--r", `${(4 + Math.random() * 7).toFixed(1)}px`);
    dot.style.animationDelay = `${(Math.random() * 0.08).toFixed(3)}s`;
    root.appendChild(dot);
  }

  document.body.appendChild(root);
  setTimeout(() => root.remove(), 1400);
}

/** Radial oil-spill View Transition expanding from click coordinates (x, y), with amber veil fallback */
function spillThemeAt(x: number, y: number, apply: () => void) {
  if (typeof document === "undefined") {
    apply();
    return;
  }
  const r = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
  if (prefersReducedMotion()) {
    apply();
    return;
  }

  const docAny = document as any;
  if (typeof docAny.startViewTransition === "function") {
    const html = document.documentElement;
    html.style.setProperty("--spill-x", `${x}px`);
    html.style.setProperty("--spill-y", `${y}px`);
    html.style.setProperty("--spill-r", `${r}px`);
    let done = false;
    const run = () => {
      if (!done) {
        done = true;
        apply();
      }
    };
    try {
      const t = docAny.startViewTransition(run);
      [t.ready, t.finished, t.updateCallbackDone].forEach((p: Promise<any>) => p?.catch?.(run));
    } catch {
      run();
    }
    oilSplashAt(x, y, { drops: 14, size: 1.3 });
    return;
  }

  // Fallback when View Transitions API is unavailable
  const veil = document.createElement("div");
  veil.className = "spill-veil";
  veil.style.left = `${x}px`;
  veil.style.top = `${y}px`;
  veil.style.setProperty("--r", `${r}px`);
  document.body.appendChild(veil);
  oilSplashAt(x, y, { drops: 14, size: 1.3 });
  setTimeout(apply, 420);
  setTimeout(() => veil.classList.add("out"), 520);
  setTimeout(() => veil.remove(), 1100);
}

export const useUiStore = defineStore("ui", () => {
  const saved = typeof window !== "undefined" ? localStorage.getItem("jelantahku_theme") : null;
  const theme = ref<ThemeMode>(saved === "dark" ? "dark" : "light");

  const oilSpillActive = ref(false);
  const oilSpillKey = ref(0);
  const searchQuery = ref("");
  const certTrigger = ref(0);

  let spillTimer: ReturnType<typeof setTimeout> | null = null;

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

  function triggerOilSpill(ev?: MouseEvent) {
    if (ev && typeof window !== "undefined") {
      const rect = (ev.currentTarget as HTMLElement | null)?.getBoundingClientRect?.();
      const x = rect ? rect.left + rect.width / 2 : ev.clientX;
      const y = rect ? rect.top + rect.height / 2 : ev.clientY;
      oilSplashAt(x, y, { drops: 14, size: 1.3 });
    }
    oilSpillKey.value += 1;
    oilSpillActive.value = true;
    if (spillTimer) clearTimeout(spillTimer);
    spillTimer = setTimeout(() => {
      oilSpillActive.value = false;
    }, 1750);
  }

  function toggleTheme(ev?: MouseEvent) {
    const next: ThemeMode = theme.value === "dark" ? "light" : "dark";
    let x = typeof window !== "undefined" ? window.innerWidth - 110 : 900;
    let y = 48;
    if (ev && typeof window !== "undefined") {
      const rect = (ev.currentTarget as HTMLElement | null)?.getBoundingClientRect?.();
      if (rect) {
        x = rect.left + rect.width / 2;
        y = rect.top + rect.height / 2;
      } else if (ev.clientX || ev.clientY) {
        x = ev.clientX;
        y = ev.clientY;
      }
    }
    spillThemeAt(x, y, () => setTheme(next));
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
