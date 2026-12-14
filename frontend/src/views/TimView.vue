<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { ExternalLink } from "lucide-vue-next";

type Member = {
  name: string;
  nim: string;
  photo: string;
  github: string;
  roles: string[];
  work: string[];
};

const members: Member[] = [
  {
    name: "Hafizul Hanif",
    nim: "23367025",
    photo: "/images/tim/hafizul.webp",
    github: "HafizzN",
    roles: ["Backend", "Frontend"],
    work: [
      "Menyatukan antarmuka Vue, API Express, dan PostgreSQL",
      "Logika setoran, dompet, voucher, dan distribusi",
      "Hak akses 5 peran dan halaman Admin",
      "Deploy ke Render dan Neon, README",
    ],
  },
  {
    name: "Wandi Akbar Zein",
    nim: "23367053",
    photo: "/images/tim/wandi.webp",
    github: "zein-phn",
    roles: ["Backend", "Database"],
    work: ["Chatbot JelaBot", "Konfigurasi deploy Render", "Keamanan endpoint produksi", "Logo JelantahKu dan README"],
  },
  {
    name: "Dea Anantha Putri",
    nim: "23367011",
    photo: "/images/tim/dea.webp",
    github: "deaanantha369-star",
    roles: ["Frontend"],
    work: ["Palet warna dan tampilan antarmuka", "Paket ikon", "Halaman Profil Tim"],
  },
  {
    name: "Muhammad Ikhwan Alwavy",
    nim: "24367018",
    photo: "/images/tim/ikhwan.webp",
    github: "Sirikhwan15",
    roles: ["Riset ide", "Fitur", "Uji pengguna"],
    work: [
      "Riset masalah minyak jelantah",
      "Papan peringkat dan sertifikat dampak",
      "Dasbor untuk setiap peran",
      "Uji coba bersama pengguna",
    ],
  },
  {
    name: "Gian Agra Prana",
    nim: "23367022",
    photo: "/images/tim/gian.webp",
    github: "gianagra",
    roles: ["CSS", "Pengujian"],
    work: ["Desain ulang tampilan", "Mode gelap dan terang", "Uji tampilan responsif", "Laporan Bab III dan IV"],
  },
];

const misi = [
  "Membuat setor jelantah semudah memesan jemputan: kurir datang, minyak ditakar di tempat, saldo langsung masuk.",
  "Mencatat setiap liter secara terbuka, dari dapur warga sampai fasilitas biodiesel.",
  "Memberi nilai nyata bagi rumah tangga dan UMKM lewat saldo Rupiah, poin, dan voucher.",
  "Menyalurkan jelantah ke fasilitas pengolahan resmi agar kembali menjadi energi bersih.",
  "Mengukur dan melaporkan dampaknya: air yang terlindungi dan emisi yang berkurang.",
];

// Elemen muncul saat masuk layar; satu observer untuk semuanya.
const root = ref<HTMLElement | null>(null);
let io: IntersectionObserver | null = null;
onMounted(() => {
  const els = root.value?.querySelectorAll<HTMLElement>("[data-reveal]") ?? [];
  if (!("IntersectionObserver" in window)) {
    els.forEach((el) => el.classList.add("in"));
    return;
  }
  io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          e.target.classList.add("in");
          io?.unobserve(e.target);
        }
      }
    },
    { threshold: 0.15 }
  );
  els.forEach((el) => io!.observe(el));
});
onBeforeUnmount(() => io?.disconnect());

// Kemiringan kartu mengikuti kursor (hanya transform, tanpa reflow).
function tilt(ev: PointerEvent) {
  if (ev.pointerType !== "mouse") return;
  const el = ev.currentTarget as HTMLElement;
  const r = el.getBoundingClientRect();
  const x = (ev.clientX - r.left) / r.width - 0.5;
  const y = (ev.clientY - r.top) / r.height - 0.5;
  el.style.setProperty("--rx", `${(-y * 6).toFixed(2)}deg`);
  el.style.setProperty("--ry", `${(x * 8).toFixed(2)}deg`);
  el.style.setProperty("--gx", `${((x + 0.5) * 100).toFixed(1)}%`);
  el.style.setProperty("--gy", `${((y + 0.5) * 100).toFixed(1)}%`);
}
function untilt(ev: PointerEvent) {
  const el = ev.currentTarget as HTMLElement;
  el.style.setProperty("--rx", "0deg");
  el.style.setProperty("--ry", "0deg");
}
</script>

<template>
  <div ref="root" class="tim">
    <!-- Latar berwarna di balik kaca: bola cahaya dan gelembung minyak -->
    <div class="backdrop" aria-hidden="true">
      <i class="orb o1"></i>
      <i class="orb o2"></i>
      <i class="orb o3"></i>
      <i class="orb o4"></i>
    </div>
    <div class="bubbles" aria-hidden="true">
      <i v-for="n in 7" :key="n" :style="{ '--i': n }"></i>
    </div>

    <header class="hero">
      <p class="kicker glass">Kelompok 4 · Proyek Akhir Pengembangan Web</p>
      <h1>
        <span class="line"><span>Lima orang</span></span>
        <span class="line"><span>di balik setiap <em>liter</em></span></span>
      </h1>
      <p class="lede">
        JelantahKu kami bangun agar minyak goreng bekas tidak lagi dibuang ke saluran air,
        tetapi kembali menjadi saldo bagi warga dan bahan bakar hayati.
      </p>

      <!-- Pipa minyak: tetesan mengalir di sepanjang garis -->
      <svg class="pipe" viewBox="0 0 600 40" preserveAspectRatio="none" aria-hidden="true">
        <path class="pipe-track" d="M0 20 C 120 4, 200 36, 300 20 S 480 4, 600 20" />
        <path class="pipe-oil" pathLength="1" d="M0 20 C 120 4, 200 36, 300 20 S 480 4, 600 20" />
      </svg>
    </header>

    <!-- Visi & Misi -->
    <section class="vm" aria-labelledby="vm-title">
      <div class="visi glass glass-dark" data-reveal style="--d: 0ms">
        <h2 id="vm-title" class="vm-label">Visi</h2>
        <p class="visi-text">
          Menjadi platform daur ulang minyak jelantah yang paling dipercaya warga Kota Padang,
          hingga tidak ada lagi minyak bekas yang dibuang ke saluran air.
        </p>
        <svg class="visi-drop" viewBox="0 0 60 80" aria-hidden="true">
          <path d="M30 4 C 30 4, 6 36, 6 52 a24 24 0 0 0 48 0 C 54 36, 30 4, 30 4 Z" />
        </svg>
      </div>

      <div class="misi glass" data-reveal style="--d: 120ms">
        <h2 class="vm-label">Misi</h2>
        <ol>
          <li v-for="(m, i) in misi" :key="i" :style="{ '--k': i }">
            <span class="mi-num" aria-hidden="true">{{ i + 1 }}</span>
            <span>{{ m }}</span>
          </li>
        </ol>
      </div>
    </section>

    <h2 class="sec-title" data-reveal style="--d: 0ms">Anggota kelompok</h2>

    <!-- Anggota -->
    <section class="crew" aria-label="Anggota tim">
      <article
        v-for="(m, i) in members"
        :key="m.nim"
        class="card glass"
        data-reveal
        :style="{ '--d': `${i * 110}ms` }"
        @pointermove="tilt"
        @pointerleave="untilt"
      >
        <div class="glare" aria-hidden="true"></div>
        <div class="drop-wrap">
          <div class="drop">
            <img :src="m.photo" :alt="`Foto ${m.name}`" width="480" height="480" loading="lazy" decoding="async" />
          </div>
          <span class="ripple" aria-hidden="true"></span>
        </div>
        <div class="body">
          <ul class="roles">
            <li v-for="r in m.roles" :key="r">{{ r }}</li>
          </ul>
          <h3>{{ m.name }}</h3>
          <p class="nim">NIM <b>{{ m.nim }}</b></p>
          <ul class="work">
            <li v-for="w in m.work" :key="w">{{ w }}</li>
          </ul>
          <a class="gh" :href="`https://github.com/${m.github}`" target="_blank" rel="noopener">
            @{{ m.github }} <ExternalLink class="h-3.5 w-3.5" />
          </a>
        </div>
      </article>
    </section>

    <footer class="foot glass" data-reveal style="--d: 0ms">
      <p>
        DGT1.62.7009 Pengembangan Web · Dosen pengampu Randi Proska Sandra, S.Pd., M.Sc.<br />
        Program Studi Bisnis Digital, Fakultas Ekonomi dan Bisnis, Universitas Negeri Padang · 2026
      </p>
      <a class="gh" href="https://github.com/HafizzN/Jelantahku" target="_blank" rel="noopener">
        Lihat kode di GitHub <ExternalLink class="h-3.5 w-3.5" />
      </a>
    </footer>
  </div>
</template>

<style scoped>
.tim {
  --oil: #f2a516;
  --oil-hi: #ffd66b;
  --oil-deep: #c97a06;
  --teal: #0f766e;
  /* Kaca terang */
  --glass-bg: linear-gradient(145deg, rgba(255, 255, 255, 0.55), rgba(255, 255, 255, 0.22));
  --glass-border: rgba(255, 255, 255, 0.7);
  --glass-shine: inset 0 1px 0 rgba(255, 255, 255, 0.9), inset 0 -1px 0 rgba(255, 255, 255, 0.25);
  --glass-shadow: 0 24px 50px -28px rgba(11, 31, 28, 0.35);
  position: relative;
  max-width: 1120px;
  margin: 0 auto;
  padding: 28px 20px 56px;
  color: var(--jk-ink);
  isolation: isolate;
}
:global(html.dark .tim) {
  --glass-bg: linear-gradient(145deg, rgba(40, 84, 74, 0.45), rgba(12, 33, 29, 0.25));
  --glass-border: rgba(127, 209, 190, 0.22);
  --glass-shine: inset 0 1px 0 rgba(255, 255, 255, 0.12), inset 0 -1px 0 rgba(255, 255, 255, 0.03);
  --glass-shadow: 0 24px 50px -28px rgba(0, 0, 0, 0.7);
}

/* ---------- Permukaan kaca ---------- */
.glass {
  background: var(--glass-bg);
  border: 1px solid var(--glass-border);
  box-shadow: var(--glass-shine), var(--glass-shadow);
  backdrop-filter: blur(18px) saturate(160%);
  -webkit-backdrop-filter: blur(18px) saturate(160%);
}
.glass-dark {
  background: linear-gradient(150deg, rgba(15, 46, 42, 0.92), rgba(22, 68, 60, 0.8) 70%, rgba(29, 90, 76, 0.72));
  border-color: rgba(255, 255, 255, 0.18);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.18), 0 30px 60px -34px rgba(11, 31, 28, 0.8);
}

/* ---------- Latar berwarna di balik kaca ---------- */
.backdrop {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
  z-index: -2;
}
.orb {
  position: absolute;
  border-radius: 50%;
  will-change: transform;
}
.o1 { width: 420px; height: 420px; top: 120px; left: -80px; background: radial-gradient(circle, rgba(242, 165, 22, 0.55), transparent 68%); animation: float1 16s ease-in-out infinite alternate; }
.o2 { width: 480px; height: 480px; top: 260px; right: -120px; background: radial-gradient(circle, rgba(15, 118, 110, 0.42), transparent 68%); animation: float2 19s ease-in-out infinite alternate; }
.o3 { width: 380px; height: 380px; top: 880px; left: 10%; background: radial-gradient(circle, rgba(104, 176, 171, 0.45), transparent 68%); animation: float2 21s ease-in-out infinite alternate-reverse; }
.o4 { width: 400px; height: 400px; top: 1180px; right: 8%; background: radial-gradient(circle, rgba(242, 165, 22, 0.42), transparent 68%); animation: float1 18s ease-in-out infinite alternate-reverse; }
@keyframes float1 { to { transform: translate3d(90px, 60px, 0) scale(1.12); } }
@keyframes float2 { to { transform: translate3d(-100px, 50px, 0) scale(0.92); } }

/* ---------- Gelembung minyak ---------- */
.bubbles {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
  z-index: -1;
}
.bubbles i {
  position: absolute;
  bottom: -60px;
  left: calc(var(--i) * 13% - 6%);
  width: calc(10px + var(--i) * 4px);
  aspect-ratio: 1;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, rgba(255, 240, 200, 0.9), rgba(242, 165, 22, 0.35) 45%, rgba(242, 165, 22, 0) 70%);
  opacity: 0;
  animation: bubble calc(9s + var(--i) * 1.3s) linear calc(var(--i) * -1.7s) infinite;
  will-change: transform, opacity;
}
@keyframes bubble {
  0% { transform: translate3d(0, 0, 0) scale(0.6); opacity: 0; }
  12% { opacity: 0.7; }
  50% { transform: translate3d(18px, -55vh, 0) scale(1); }
  100% { transform: translate3d(-12px, -110vh, 0) scale(1.15); opacity: 0; }
}

/* ---------- Hero ---------- */
.hero {
  text-align: center;
  margin-bottom: 36px;
}
.kicker {
  display: inline-block;
  font-size: 13px;
  font-weight: 600;
  color: var(--teal);
  padding: 6px 14px;
  border-radius: 999px;
  animation: fadeIn 0.6s ease both;
}
:global(html.dark .tim .kicker) { color: #7fd1be; }
h1 {
  margin: 16px 0 12px;
  font-size: clamp(34px, 6vw, 64px);
  line-height: 1.02;
  font-weight: 800;
  letter-spacing: -0.03em;
}
h1 .line { display: block; overflow: hidden; padding-bottom: 0.06em; }
h1 .line > span {
  display: inline-block;
  transform: translateY(105%);
  animation: lineUp 0.9s cubic-bezier(0.2, 0.8, 0.2, 1) forwards;
}
h1 .line:nth-child(2) > span { animation-delay: 0.12s; }
h1 em {
  font-style: normal;
  background: linear-gradient(100deg, var(--oil-deep), var(--oil) 40%, var(--oil-hi) 55%, var(--oil) 70%, var(--oil-deep));
  background-size: 250% 100%;
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  animation: sheen 4s ease-in-out 1s infinite;
}
.lede {
  max-width: 560px;
  margin: 0 auto;
  font-size: 16px;
  line-height: 1.6;
  color: var(--jk-ink-2);
  animation: fadeIn 0.8s ease 0.35s both;
}
.pipe {
  display: block;
  width: min(560px, 90%);
  height: 40px;
  margin: 22px auto 0;
  overflow: visible;
}
.pipe-track {
  fill: none;
  stroke: var(--jk-line-strong);
  stroke-width: 6;
  stroke-linecap: round;
}
.pipe-oil {
  fill: none;
  stroke: var(--oil);
  stroke-width: 4;
  stroke-linecap: round;
  stroke-dasharray: 0.08 0.92;
  stroke-dashoffset: 1;
  animation: flow 2.6s linear 0.6s infinite;
  filter: drop-shadow(0 0 6px rgba(242, 165, 22, 0.6));
}

@keyframes lineUp { to { transform: translateY(0); } }
@keyframes fadeIn { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
@keyframes sheen { 0%, 100% { background-position: 100% 0; } 50% { background-position: 0 0; } }
@keyframes flow { to { stroke-dashoffset: 0; } }

/* ---------- Visi & Misi ---------- */
.vm {
  display: grid;
  grid-template-columns: 1fr;
  gap: 22px;
  margin-bottom: 44px;
}
@media (min-width: 860px) {
  .vm { grid-template-columns: 5fr 6fr; }
}
.vm-label {
  margin: 0 0 12px;
  font-size: 14px;
  font-weight: 800;
  color: var(--oil);
}
.visi {
  position: relative;
  overflow: hidden;
  padding: 30px 30px 34px;
  border-radius: 28px;
  color: #f3f5ef;
  opacity: 0;
}
.visi.in { opacity: 1; animation: cardIn 0.8s cubic-bezier(0.2, 0.8, 0.2, 1) var(--d) backwards; }
.visi-text {
  position: relative;
  z-index: 1;
  margin: 0;
  font-size: clamp(20px, 2.4vw, 26px);
  line-height: 1.35;
  font-weight: 700;
  letter-spacing: -0.01em;
}
.visi-drop {
  position: absolute;
  right: -18px;
  bottom: -26px;
  width: 150px;
  fill: rgba(242, 165, 22, 0.2);
  animation: bob 6s ease-in-out infinite;
}
@keyframes bob {
  0%, 100% { transform: translateY(0) rotate(-6deg); }
  50% { transform: translateY(-10px) rotate(4deg); }
}
.misi {
  padding: 28px 28px 24px;
  border-radius: 28px;
  opacity: 0;
}
.misi.in { opacity: 1; animation: cardIn 0.8s cubic-bezier(0.2, 0.8, 0.2, 1) var(--d) backwards; }
.misi ol {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 12px;
}
.misi li {
  display: flex;
  gap: 14px;
  align-items: flex-start;
  font-size: 15px;
  line-height: 1.5;
  color: var(--jk-ink-2);
  opacity: 0;
}
.misi.in li { animation: slideIn 0.6s cubic-bezier(0.2, 0.8, 0.2, 1) calc(var(--d) + 250ms + var(--k) * 90ms) forwards; }
@keyframes slideIn {
  from { opacity: 0; transform: translateX(-14px); }
  to { opacity: 1; transform: none; }
}
.mi-num {
  flex: none;
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  font-size: 13px;
  font-weight: 800;
  color: #5a3a00;
  background: linear-gradient(140deg, var(--oil-hi), var(--oil));
  box-shadow: 0 4px 10px -4px rgba(201, 122, 6, 0.7);
  font-variant-numeric: tabular-nums;
}
.sec-title {
  margin: 0 0 18px;
  font-size: 24px;
  font-weight: 800;
  letter-spacing: -0.01em;
  opacity: 0;
}
.sec-title.in { animation: fadeIn 0.6s ease forwards; }

/* ---------- Kartu anggota ---------- */
.crew {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 22px;
}
.crew > .card { flex: 0 1 calc((100% - 44px) / 3); }
@media (max-width: 900px) { .crew > .card { flex-basis: calc((100% - 22px) / 2); } }
@media (max-width: 560px) { .crew > .card { flex-basis: 100%; } }

.card {
  --rx: 0deg;
  --ry: 0deg;
  --gx: 50%;
  --gy: 50%;
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 18px;
  padding: 30px 24px 26px;
  border-radius: 28px;
  transform: perspective(900px) rotateX(var(--rx)) rotateY(var(--ry));
  transition: transform 0.25s ease, box-shadow 0.3s ease;
  overflow: hidden;
  opacity: 0;
}
.card:hover { box-shadow: var(--glass-shine), 0 34px 60px -30px rgba(201, 122, 6, 0.55); }
.card.in { opacity: 1; animation: cardIn 0.8s cubic-bezier(0.2, 0.8, 0.2, 1) var(--d) backwards; }
@keyframes cardIn {
  from { opacity: 0; transform: perspective(900px) translateY(40px) scale(0.96); }
  to { opacity: 1; transform: perspective(900px); }
}
/* Pantulan cahaya di permukaan kaca, mengikuti kursor */
.glare {
  position: absolute;
  inset: 0;
  background: radial-gradient(420px circle at var(--gx) var(--gy), rgba(255, 255, 255, 0.35), transparent 50%);
  mix-blend-mode: soft-light;
  opacity: 0;
  transition: opacity 0.3s ease;
  pointer-events: none;
}
.card:hover .glare { opacity: 1; }

/* Foto bulat dengan cincin minyak */
.drop-wrap {
  position: relative;
  width: 132px;
  height: 132px;
  margin-top: 6px;
}
.drop {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  overflow: hidden;
  background: linear-gradient(160deg, var(--oil-hi), var(--oil-deep));
  padding: 4px;
  box-shadow: 0 14px 30px -12px rgba(201, 122, 6, 0.7);
}
.drop img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 50%;
  background: var(--jk-tile-soft);
  transition: transform 0.5s cubic-bezier(0.2, 0.8, 0.2, 1);
}
.card:hover .drop img { transform: scale(1.07); }
/* Kilau yang menyapu foto saat disorot */
.drop::after {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: linear-gradient(120deg, transparent 35%, rgba(255, 255, 255, 0.55) 50%, transparent 65%);
  transform: translateX(-120%);
  pointer-events: none;
}
.card:hover .drop::after { animation: glint 0.9s ease; }
@keyframes glint { to { transform: translateX(120%); } }

/* Foto jatuh lalu memercik saat kartu muncul */
.card.in .drop { animation: drip 0.9s cubic-bezier(0.3, 1.4, 0.5, 1) calc(var(--d) + 150ms) backwards; }
@keyframes drip {
  0% { transform: translateY(-46px) scale(0.7); opacity: 0; }
  60% { transform: translateY(4px) scale(1.04, 0.96); opacity: 1; }
  100% { transform: translateY(0) scale(1); }
}
.ripple {
  position: absolute;
  left: 50%;
  bottom: -14px;
  width: 140px;
  height: 22px;
  margin-left: -70px;
  border-radius: 50%;
  border: 2px solid var(--oil);
  opacity: 0;
  transform: scale(0.3);
}
.card.in .ripple { animation: splash 1s ease-out calc(var(--d) + 650ms) forwards; }
@keyframes splash {
  0% { opacity: 0.8; transform: scale(0.3); }
  100% { opacity: 0; transform: scale(1.25); }
}

.body { position: relative; width: 100%; }
.roles {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 6px;
  margin: 0 0 10px;
  padding: 0;
  list-style: none;
}
.roles li {
  font-size: 12px;
  font-weight: 700;
  padding: 4px 11px;
  border-radius: 999px;
  color: var(--teal);
  background: rgba(255, 255, 255, 0.5);
  border: 1px solid rgba(15, 118, 110, 0.2);
}
:global(html.dark .tim .roles li) { color: #7fd1be; background: rgba(127, 209, 190, 0.1); border-color: rgba(127, 209, 190, 0.22); }
h3 {
  margin: 0;
  font-size: 21px;
  font-weight: 800;
  letter-spacing: -0.01em;
}
.nim {
  margin: 4px 0 14px;
  font-size: 13px;
  color: var(--jk-ink-3);
}
.nim b { color: var(--jk-ink-2); font-variant-numeric: tabular-nums; }
.work {
  margin: 0 0 16px;
  padding: 0;
  list-style: none;
  text-align: left;
  display: grid;
  gap: 7px;
}
.work li {
  position: relative;
  padding-left: 18px;
  font-size: 14px;
  line-height: 1.45;
  color: var(--jk-ink-2);
}
.work li::before {
  content: "";
  position: absolute;
  left: 2px;
  top: 7px;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--oil);
}
.gh {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 700;
  color: var(--jk-ink);
  text-decoration: none;
  padding: 7px 14px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.35);
  border: 1px solid var(--glass-border);
  transition: background 0.2s ease, border-color 0.2s ease, transform 0.2s ease;
}
:global(html.dark .tim .gh) { background: rgba(255, 255, 255, 0.05); }
.gh:hover { border-color: var(--oil); background: color-mix(in srgb, var(--oil) 18%, transparent); transform: translateY(-1px); }
.gh:focus-visible { outline: 3px solid var(--oil); outline-offset: 2px; }

.foot {
  margin-top: 36px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 20px 24px;
  border-radius: 20px;
  font-size: 13px;
  line-height: 1.6;
  color: var(--jk-ink-3);
  opacity: 0;
}
.foot.in { animation: fadeIn 0.7s ease forwards; }
.foot p { margin: 0; }

@media (max-width: 520px) {
  .tim { padding: 20px 14px 40px; }
  .card { padding: 26px 18px 22px; }
}

/* Peramban tanpa backdrop-filter: kaca dibuat lebih padat agar teks tetap terbaca */
@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
  .glass { background: var(--jk-tile-solid); }
  .glass-dark { background: #16443c; }
}

/* Hormati pengguna yang mematikan animasi */
@media (prefers-reduced-motion: reduce) {
  .tim *, .tim *::before, .tim *::after {
    animation: none !important;
    transition: none !important;
  }
  .card, .foot, .visi, .misi, .misi li, .sec-title { opacity: 1; transform: none; }
  h1 .line > span { transform: none; }
  .bubbles { display: none; }
}
</style>
