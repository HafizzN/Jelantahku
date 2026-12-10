import type { Directive } from "vue";

/**
 * Rare interactive effect #1: Cursor-tracked radial border/surface spotlight
 * + subtle 3D perspective micro-tilt (60fps via requestAnimationFrame).
 */
export const vSpotlight: Directive<HTMLElement, { tilt?: boolean } | undefined> = {
  mounted(el, binding) {
    el.classList.add("spotlight-surface");
    const enableTilt = binding.value?.tilt !== false;
    let rafId = 0;

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const rect = el.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        el.style.setProperty("--mx", `${x}px`);
        el.style.setProperty("--my", `${y}px`);
        el.style.setProperty("--spot-opacity", "1");

        if (enableTilt && rect.width > 0 && rect.height > 0) {
          const nx = (x / rect.width - 0.5) * 2; // -1..1
          const ny = (y / rect.height - 0.5) * 2;
          const rx = (-ny * 3.2).toFixed(2);
          const ry = (nx * 3.2).toFixed(2);
          el.style.transform = `perspective(960px) rotateX(${rx}deg) rotateY(${ry}deg) translateY(-4px)`;
        }
      });
    };

    const onLeave = () => {
      cancelAnimationFrame(rafId);
      el.style.setProperty("--spot-opacity", "0");
      if (enableTilt) {
        el.style.transform = "";
      }
    };

    (el as any).__spotMove = onMove;
    (el as any).__spotLeave = onLeave;
    el.addEventListener("pointermove", onMove, { passive: true });
    el.addEventListener("pointerleave", onLeave, { passive: true });
  },
  unmounted(el) {
    if ((el as any).__spotMove) el.removeEventListener("pointermove", (el as any).__spotMove);
    if ((el as any).__spotLeave) el.removeEventListener("pointerleave", (el as any).__spotLeave);
  },
};

/**
 * Rare interactive effect #2: Tactile magnetic pull toward pointer on CTAs.
 */
export const vMagnetic: Directive<HTMLElement, number | undefined> = {
  mounted(el, binding) {
    const strength = typeof binding.value === "number" ? binding.value : 0.22;
    let rafId = 0;

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const rect = el.getBoundingClientRect();
        const dx = (e.clientX - (rect.left + rect.width / 2)) * strength;
        const dy = (e.clientY - (rect.top + rect.height / 2)) * strength;
        el.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(1.025)`;
      });
    };

    const onLeave = () => {
      cancelAnimationFrame(rafId);
      el.style.transform = "";
    };

    (el as any).__magMove = onMove;
    (el as any).__magLeave = onLeave;
    el.addEventListener("pointermove", onMove, { passive: true });
    el.addEventListener("pointerleave", onLeave, { passive: true });
  },
  unmounted(el) {
    if ((el as any).__magMove) el.removeEventListener("pointermove", (el as any).__magMove);
    if ((el as any).__magLeave) el.removeEventListener("pointerleave", (el as any).__magLeave);
  },
};
