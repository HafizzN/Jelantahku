/**
 * Full-screen "spilled cooking oil" effect.
 *
 * 1. A glossy black-to-gold puddle with an organic, wobbly edge spreads out from (x, y)
 *    until it covers the viewport.
 * 2. `onCovered` runs while the screen is hidden under the oil (e.g. swap theme).
 * 3. The oil drains downward as a dripping curtain, revealing the page again.
 */

const SPREAD_MS = 720;
const HOLD_MS = 90;
const DRAIN_MS = 950;

let running = false;

const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Random organic blob path inside a 100x100 box, as a smooth closed Bezier curve. */
function blobPath(points = 16): string {
  const pts: [number, number][] = [];
  for (let i = 0; i < points; i++) {
    const a = (i / points) * Math.PI * 2;
    // mostly round with a few longer "fingers" where the oil runs ahead
    const finger = Math.random() < 0.28 ? 0.12 : 0;
    const r = 50 * (0.8 + Math.random() * 0.08 + finger);
    pts.push([50 + Math.cos(a) * r, 50 + Math.sin(a) * r]);
  }
  const p = (i: number) => pts[(i + points) % points];
  let d = `M${p(0)[0].toFixed(2)},${p(0)[1].toFixed(2)}`;
  for (let i = 0; i < points; i++) {
    const [x0, y0] = p(i - 1);
    const [x1, y1] = p(i);
    const [x2, y2] = p(i + 1);
    const [x3, y3] = p(i + 2);
    const c1x = x1 + (x2 - x0) / 6;
    const c1y = y1 + (y2 - y0) / 6;
    const c2x = x2 - (x3 - x1) / 6;
    const c2y = y2 - (y3 - y1) / 6;
    d += ` C${c1x.toFixed(2)},${c1y.toFixed(2)} ${c2x.toFixed(2)},${c2y.toFixed(2)} ${x2.toFixed(2)},${y2.toFixed(2)}`;
  }
  return d + "Z";
}

function blobMask(): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="${blobPath()}" fill="#000"/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/**
 * Sheet for the drain phase (viewBox 1440 x 1160). The body spans y=160..1160
 * (= the viewport); above it, a wavy top edge with oil strands still clinging
 * upward, which become visible as the sheet slides down.
 */
function curtainSvg(): string {
  const TOP = 160;
  const gradId = `oil-curtain-grad-${Math.random().toString(36).slice(2, 8)}`;
  const shine: string[] = [];
  const drops: string[] = [];
  let d = `M0,1160 L0,${TOP}`;
  let x = 0;
  while (x < 1440) {
    const gap = 60 + Math.random() * 110;
    const nx = Math.min(1440, x + gap);
    // gentle wave between strands
    const sag = TOP - 6 - Math.random() * 16;
    d += ` Q${((x + nx) / 2).toFixed(1)},${sag.toFixed(1)} ${nx.toFixed(1)},${TOP}`;
    x = nx;
    if (x >= 1440) break;
    if (Math.random() < 0.6) {
      // strand: wide at the base, thin neck, round drop at the tip
      const len = 40 + Math.random() * 110;
      const w = 22 + Math.random() * 20;
      const tip = TOP - len;
      const r = w * 0.45;
      d += ` C${x + w * 0.2},${TOP - 8} ${x + w * 0.38},${tip + len * 0.45} ${x + w * 0.42},${tip + r}`;
      d += ` A${r},${r} 0 1,1 ${x + w * 0.58},${tip + r}`;
      d += ` C${x + w * 0.62},${tip + len * 0.45} ${x + w * 0.8},${TOP - 8} ${x + w},${TOP}`;
      shine.push(
        `<path d="M${x + w * 0.42},${TOP - 10} L${x + w * 0.46},${tip + r * 2}" stroke="#FFD60A" stroke-width="2.4" stroke-linecap="round" opacity="0.7"/>`
      );
      if (len > 90) {
        drops.push(
          `<circle class="oil-curtain-drop" cx="${x + w / 2}" cy="${tip - 10}" r="${(r * 0.9).toFixed(1)}" style="animation-delay:${(Math.random() * 0.3).toFixed(2)}s"/>`
        );
      }
      x += w;
    }
  }
  d += " L1440,1160 Z";
  return `<svg viewBox="0 0 1440 1160" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <linearGradient id="${gradId}" gradientUnits="userSpaceOnUse" x1="0" y1="${TOP}" x2="0" y2="1160">
        <stop offset="0%" stop-color="#000000"/>
        <stop offset="30%" stop-color="#0B0703"/>
        <stop offset="46%" stop-color="#2E1A00"/>
        <stop offset="62%" stop-color="#9A5800"/>
        <stop offset="78%" stop-color="#F29F05"/>
        <stop offset="100%" stop-color="#FFD60A"/>
      </linearGradient>
    </defs>
    <path d="${d}" fill="url(#${gradId})" stroke="#FFC400" stroke-width="3"/>
    ${shine.join("")}
    <g fill="#000" stroke="#FFC400" stroke-width="2">${drops.join("")}</g>
  </svg>`;
}

/** Small splash: puddle + droplets flying out from (x, y). */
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

/**
 * Spill oil over the whole screen from (x, y). `onCovered` runs once the
 * viewport is fully hidden. Defaults to the centre of the screen.
 */
export function playOilSpill(x?: number, y?: number, onCovered?: () => void) {
  if (typeof document === "undefined" || prefersReducedMotion() || running) {
    onCovered?.();
    return;
  }
  running = true;

  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const cx = x ?? vw / 2;
  const cy = y ?? vh / 2;
  // blob's inner edge sits at ~80% of its half-size, so oversize to fully cover
  const reach = Math.hypot(Math.max(cx, vw - cx), Math.max(cy, vh - cy));
  const diameter = (reach / 0.8) * 2 + 40;

  const stage = document.createElement("div");
  stage.className = "oil-spill-stage";
  stage.style.setProperty("--x", `${cx}px`);
  stage.style.setProperty("--y", `${cy}px`);
  stage.style.setProperty("--d", `${diameter}px`);
  stage.style.setProperty("--spread", `${SPREAD_MS}ms`);
  stage.style.setProperty("--drain", `${DRAIN_MS}ms`);

  const mask = blobMask();
  const rim = document.createElement("div");
  rim.className = "oil-spill-rim";
  const pool = document.createElement("div");
  pool.className = "oil-spill-pool";
  for (const el of [rim, pool]) {
    el.style.maskImage = mask;
    el.style.setProperty("-webkit-mask-image", mask);
  }
  const shine = document.createElement("div");
  shine.className = "oil-spill-shine";

  const curtain = document.createElement("div");
  curtain.className = "oil-spill-curtain";
  curtain.innerHTML = curtainSvg();

  stage.append(rim, pool, shine, curtain);
  document.body.appendChild(stage);
  oilSplashAt(cx, cy, { drops: 16, size: 1.4 });

  setTimeout(() => {
    onCovered?.();
    stage.classList.add("is-covered");
    setTimeout(() => stage.classList.add("is-draining"), HOLD_MS);
    setTimeout(() => {
      stage.remove();
      running = false;
    }, HOLD_MS + DRAIN_MS + 80);
  }, SPREAD_MS);
}
