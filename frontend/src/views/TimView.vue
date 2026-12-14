<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { ChevronLeft, ChevronRight, ExternalLink, Github, Instagram, Linkedin, Mail, X } from "lucide-vue-next";

type Member = {
  name: string;
  /** Nama panggilan untuk label di barisan anggota. */
  nick: string;
  nim: string;
  photo: string;
  /** Foto seluruh badan tanpa latar, beserta ukuran aslinya (mencegah lompatan tata letak). */
  full: { src: string; w: number; h: number };
  bio: string;
  github: string;
  /** Kontak opsional; yang kosong tidak ditampilkan. */
  instagram?: string;
  linkedin?: string;
  email?: string;
  roles: string[];
  work: string[];
};

const members: Member[] = [
  {
    name: "Hafizul Hanif",
    nick: "Hafizul",
    nim: "23367025",
    photo: "/images/tim/hafizul.webp",
    full: { src: "/images/tim/hafizul-full.webp", w: 284, h: 900 },
    bio: "Merangkai semua bagian JelantahKu menjadi satu aplikasi utuh, dari tampilan Vue sampai API dan basis data. Memastikan setiap liter yang disetor tercatat benar hingga saldonya masuk ke dompet warga.",
    github: "HafizzN",
    instagram: "hfizzzhnif",
    linkedin: "hafizul-hanif-0a51b1289",
    email: "hafizulhanifr@gmail.com",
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
    nick: "Wandi",
    nim: "23367053",
    photo: "/images/tim/wandi.webp",
    full: { src: "/images/tim/wandi-full.webp", w: 250, h: 900 },
    bio: "Membangun JelaBot, asisten yang menjawab pertanyaan warga seputar setor jelantah. Menjaga aplikasi tetap aman dan stabil saat berjalan di server produksi.",
    github: "zein-phn",
    instagram: "wandiakbr_zeinpohan",
    linkedin: "wandi-akbar-zein-b15a4a454",
    email: "wandiakbarzein@gmail.com",
    roles: ["Backend", "Database"],
    work: ["Chatbot JelaBot", "Konfigurasi deploy Render", "Keamanan endpoint produksi", "Logo JelantahKu dan README"],
  },
  {
    name: "Dea Anantha Putri",
    nick: "Dea",
    nim: "23367011",
    photo: "/images/tim/dea.webp",
    full: { src: "/images/tim/dea-full.webp", w: 320, h: 900 },
    bio: "Menentukan wajah JelantahKu: palet warna, ikon, dan tata letak yang ramah bagi warga. Ia juga menyusun halaman profil tim ini dan menguji aplikasi langsung bersama calon pengguna.",
    github: "deaanantha369-star",
    instagram: "deaananthap",
    linkedin: "dea-anantha-putri-1b6b3a280",
    email: "deaanantha369@gmail.com",
    roles: ["Frontend", "Uji pengguna"],
    work: ["Palet warna dan tampilan antarmuka", "Paket ikon", "Halaman Profil Tim", "Uji coba bersama pengguna"],
  },
  {
    name: "Muhammad Ikhwan Alwavy",
    nick: "Ikhwan",
    nim: "24367018",
    photo: "/images/tim/ikhwan.webp",
    full: { src: "/images/tim/ikhwan-full.webp", w: 318, h: 900 },
    bio: "Berangkat dari masalah nyata minyak jelantah di Padang, lalu menerjemahkannya menjadi fitur seperti papan peringkat dan dasbor tiap peran.",
    github: "Sirikhwan15",
    instagram: "wan_alwavy25",
    linkedin: "muhammad-ikhwan-alwavy-55500444a",
    email: "ikhwan.alwavy0206@gmail.com",
    roles: ["Riset ide", "Fitur"],
    work: [
      "Riset masalah minyak jelantah",
      "Papan peringkat dan sertifikat dampak",
      "Dasbor untuk setiap peran",
    ],
  },
  {
    name: "Gian Agra Prana",
    nick: "Gian",
    nim: "23367022",
    photo: "/images/tim/gian.webp",
    full: { src: "/images/tim/gian-full.webp", w: 273, h: 900 },
    bio: "Merapikan tampilan agar nyaman di layar ponsel maupun laptop, termasuk mode gelap, lalu menguji tampilannya di berbagai ukuran layar.",
    github: "gianagra",
    instagram: "gianagra__",
    linkedin: "gian-agra-prana-08a860280",
    email: "gianagraprana1911@gmail.com",
    roles: ["CSS", "Pengujian"],
    work: ["Desain ulang tampilan", "Mode gelap dan terang", "Uji tampilan responsif"],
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

// ---- Barisan tim & panel profil ----
const openIdx = ref<number | null>(null);
const current = computed(() => (openIdx.value === null ? null : members[openIdx.value]));
const closeBtn = ref<HTMLButtonElement | null>(null);
const figs = ref<HTMLButtonElement[]>([]);
let lastFocus: HTMLElement | null = null;

function openMember(i: number) {
  lastFocus = document.activeElement as HTMLElement | null;
  openIdx.value = i;
}
function closeMember() {
  openIdx.value = null;
}
function step(d: number) {
  if (openIdx.value === null) return;
  openIdx.value = (openIdx.value + d + members.length) % members.length;
}
function onKey(e: KeyboardEvent) {
  if (openIdx.value === null) return;
  if (e.key === "Escape") closeMember();
  else if (e.key === "ArrowRight") step(1);
  else if (e.key === "ArrowLeft") step(-1);
}
watch(openIdx, async (now, before) => {
  // Kunci gulir halaman selama panel terbuka; kembalikan fokus saat ditutup.
  document.documentElement.style.overflow = now === null ? "" : "hidden";
  if (now !== null && before === null) {
    await nextTick();
    closeBtn.value?.focus();
  } else if (now === null) {
    (lastFocus ?? figs.value[before ?? 0])?.focus();
  }
});
// ---- Versi ponsel: kartu yang digeser ----
const deck = ref<HTMLElement | null>(null);
const deckIdx = ref(0);
let deckRaf = 0;
function onDeckScroll() {
  cancelAnimationFrame(deckRaf);
  deckRaf = requestAnimationFrame(() => {
    const el = deck.value;
    if (!el) return;
    const mid = el.scrollLeft + el.clientWidth / 2;
    let best = 0;
    let bestDist = Infinity;
    Array.from(el.children).forEach((c, i) => {
      const card = c as HTMLElement;
      const d = Math.abs(card.offsetLeft + card.offsetWidth / 2 - mid);
      if (d < bestDist) { bestDist = d; best = i; }
    });
    deckIdx.value = best;
  });
}
function goDeck(i: number) {
  const card = deck.value?.children[i] as HTMLElement | undefined;
  card?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
}

onMounted(() => window.addEventListener("keydown", onKey));
onBeforeUnmount(() => {
  window.removeEventListener("keydown", onKey);
  document.documentElement.style.overflow = "";
});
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

    <!-- Kenali tim kami: barisan anggota, sorot untuk menyala, klik untuk profil -->
    <section class="team" aria-labelledby="team-title" data-reveal style="--d: 0ms">
      <div class="team-head">
        <h2 id="team-title">Kenali tim kami</h2>
        <p class="hint-desk">Arahkan kursor atau ketuk salah satu anggota untuk membuka profilnya.</p>
        <p class="hint-mob">Geser untuk berkenalan, ketuk kartu untuk profil lengkap.</p>
      </div>

      <div class="line-up">
        <button
          v-for="(m, i) in members"
          :key="m.nim"
          ref="figs"
          type="button"
          class="fig"
          :class="{ flip: i >= members.length - 2, active: openIdx === i }"
          :style="{ '--k': i, aspectRatio: `${m.full.w} / ${m.full.h}` }"
          :aria-label="`Buka profil ${m.name}`"
          @click="openMember(i)"
        >
          <span class="panel" aria-hidden="true"></span>
          <img :src="m.full.src" :width="m.full.w" :height="m.full.h" alt="" loading="lazy" decoding="async" />
          <span class="tag" aria-hidden="true">
            <b>{{ m.name }}</b>
            <small>{{ m.roles.join(" · ") }}</small>
          </span>
          <span class="fig-name" aria-hidden="true">{{ m.nick }}</span>
        </button>
      </div>

      <!-- Versi ponsel: kartu anggota yang digeser -->
      <div ref="deck" class="deck" @scroll.passive="onDeckScroll">
        <button
          v-for="(m, i) in members"
          :key="m.nim"
          type="button"
          class="card-m"
          :class="{ current: deckIdx === i }"
          :aria-label="`Buka profil ${m.name}`"
          @click="deckIdx === i ? openMember(i) : goDeck(i)"
        >
          <span class="card-glow" aria-hidden="true"></span>
          <span class="card-panel" aria-hidden="true"></span>
          <img :src="m.full.src" :width="m.full.w" :height="m.full.h" alt="" loading="lazy" decoding="async" />
          <span class="card-cap">
            <b>{{ m.name }}</b>
            <small>{{ m.roles.join(" · ") }}</small>
            <span class="card-cta">Lihat profil <ChevronRight class="h-3.5 w-3.5" /></span>
          </span>
        </button>
      </div>
      <div class="dots" role="group" aria-label="Pilih anggota">
        <button
          v-for="(m, i) in members"
          :key="m.nim"
          type="button"
          class="dot"
          :class="{ on: deckIdx === i }"
          :aria-label="`Ke kartu ${m.nick}`"
          :aria-current="deckIdx === i"
          @click="goDeck(i)"
        ></button>
      </div>
    </section>

    <!-- Panel profil anggota -->
    <Teleport to="body">
      <Transition name="drawer">
        <div v-if="current" class="tim-drawer" @click.self="closeMember">
          <aside class="sheet" role="dialog" aria-modal="true" :aria-labelledby="`m-${current.nim}`">
            <div class="sheet-top">
              <button ref="closeBtn" type="button" class="icon-btn" aria-label="Tutup profil" @click="closeMember">
                <X class="h-5 w-5" />
              </button>
              <div class="pager">
                <button type="button" class="icon-btn" aria-label="Anggota sebelumnya" @click="step(-1)">
                  <ChevronLeft class="h-5 w-5" />
                </button>
                <span class="num">{{ (openIdx ?? 0) + 1 }} / {{ members.length }}</span>
                <button type="button" class="icon-btn" aria-label="Anggota berikutnya" @click="step(1)">
                  <ChevronRight class="h-5 w-5" />
                </button>
              </div>
            </div>

            <Transition name="swap" mode="out-in">
              <div :key="current.nim" class="sheet-body">
                <div class="sheet-text">
                  <img class="head" :src="current.photo" alt="" width="240" height="240" />
                  <h3 :id="`m-${current.nim}`">{{ current.name }}</h3>
                  <p class="nim">NIM <b>{{ current.nim }}</b></p>
                  <ul class="roles">
                    <li v-for="r in current.roles" :key="r">{{ r }}</li>
                  </ul>
                  <p class="bio">{{ current.bio }}</p>
                  <h4>Kontribusi di JelantahKu</h4>
                  <ul class="work">
                    <li v-for="w in current.work" :key="w">{{ w }}</li>
                  </ul>
                  <h4>Kontak</h4>
                  <ul class="socials">
                    <li v-if="current.instagram">
                      <a :href="`https://www.instagram.com/${current.instagram}/`" target="_blank" rel="noopener" :aria-label="`Instagram ${current.name}`">
                        <Instagram class="h-4 w-4" /> <span>@{{ current.instagram }}</span>
                      </a>
                    </li>
                    <li v-if="current.linkedin">
                      <a :href="`https://www.linkedin.com/in/${current.linkedin}/`" target="_blank" rel="noopener" :aria-label="`LinkedIn ${current.name}`">
                        <Linkedin class="h-4 w-4" /> <span>LinkedIn</span>
                      </a>
                    </li>
                    <li>
                      <a :href="`https://github.com/${current.github}`" target="_blank" rel="noopener" :aria-label="`GitHub ${current.name}`">
                        <Github class="h-4 w-4" /> <span>{{ current.github }}</span>
                      </a>
                    </li>
                    <li v-if="current.email">
                      <a :href="`mailto:${current.email}`" :aria-label="`Email ${current.name}`">
                        <Mail class="h-4 w-4" /> <span>{{ current.email }}</span>
                      </a>
                    </li>
                  </ul>
                </div>
                <div class="sheet-fig" aria-hidden="true">
                  <img :src="current.full.src" :width="current.full.w" :height="current.full.h" alt="" />
                </div>
              </div>
            </Transition>
          </aside>
        </div>
      </Transition>
    </Teleport>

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

@keyframes cardIn {
  from { opacity: 0; transform: perspective(900px) translateY(40px) scale(0.96); }
  to { opacity: 1; transform: perspective(900px); }
}

/* ---------- Kenali tim kami ---------- */
.team {
  --stage: #0f2e2a;
  position: relative;
  overflow: hidden;
  border-radius: 32px;
  padding: 34px 32px 0;
  color: #f3f5ef;
  background:
    radial-gradient(70% 60% at 50% 100%, rgba(242, 165, 22, 0.22), transparent 70%),
    repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.045) 0 1px, transparent 1px 88px),
    linear-gradient(165deg, #16443c, var(--stage) 60%);
  box-shadow: 0 40px 80px -44px rgba(11, 31, 28, 0.9), inset 0 1px 0 rgba(255, 255, 255, 0.12);
  opacity: 0;
}
.team.in { opacity: 1; animation: cardIn 0.9s cubic-bezier(0.2, 0.8, 0.2, 1) backwards; }
.team-head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 10px 24px;
}
.team-head h2 {
  margin: 0;
  font-size: clamp(36px, 6.4vw, 76px);
  line-height: 0.95;
  font-weight: 800;
  letter-spacing: -0.04em;
}
.team-head p {
  margin: 0 0 8px;
  max-width: 280px;
  font-size: 14px;
  line-height: 1.5;
  color: rgba(243, 245, 239, 0.7);
}

.line-up {
  display: flex;
  justify-content: center;
  align-items: flex-end;
  gap: clamp(6px, 2vw, 26px);
  height: clamp(340px, 42vw, 470px);
  margin-top: 18px;
}
.fig {
  --lift: 0px;
  position: relative;
  height: 100%;
  flex: none;
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;
  border-radius: 18px 18px 0 0;
}
.fig img {
  position: relative;
  z-index: 1;
  display: block;
  height: 100%;
  width: auto;
  filter: grayscale(1) brightness(0.78) contrast(1.05);
  transform: translateY(var(--lift));
  transition: filter 0.45s ease, transform 0.5s cubic-bezier(0.2, 0.8, 0.2, 1);
}
.team.in .fig img { animation: rise 0.9s cubic-bezier(0.2, 0.8, 0.2, 1) calc(200ms + var(--k) * 90ms) backwards; }
@keyframes rise { from { opacity: 0; transform: translateY(40px); } }
/* Panel oranye minyak yang naik di belakang anggota */
.panel {
  position: absolute;
  inset: 14% -10% 0;
  border-radius: 20px 20px 0 0;
  background: linear-gradient(170deg, #ffb547, #f08a1c 55%, #c9650e);
  transform: scaleY(0);
  transform-origin: bottom;
  transition: transform 0.5s cubic-bezier(0.2, 0.8, 0.2, 1);
}
.panel::before,
.panel::after {
  content: "";
  position: absolute;
  width: 18px;
  height: 18px;
  border: 2px solid rgba(255, 255, 255, 0.85);
}
.panel::before { top: 10px; left: 10px; border-right: 0; border-bottom: 0; border-radius: 6px 0 0 0; }
.panel::after { top: 10px; right: 10px; border-left: 0; border-bottom: 0; border-radius: 0 6px 0 0; }
.tag {
  position: absolute;
  z-index: 2;
  top: 16%;
  left: 100%;
  margin-left: 12px;
  width: max-content;
  max-width: 190px;
  padding: 8px 12px;
  border-radius: 12px;
  background: rgba(11, 31, 28, 0.82);
  backdrop-filter: blur(8px);
  box-shadow: 0 10px 24px -12px rgba(0, 0, 0, 0.6);
  text-align: left;
  opacity: 0;
  transform: translateX(-6px);
  transition: opacity 0.3s ease, transform 0.4s cubic-bezier(0.2, 0.8, 0.2, 1);
  pointer-events: none;
}
.fig.flip .tag { left: auto; right: 100%; margin: 0 12px 0 0; text-align: right; transform: translateX(6px); }
.tag b { display: block; font-size: 15px; font-weight: 800; line-height: 1.2; }
.tag small { display: block; margin-top: 4px; font-size: 12px; color: #ffcf7a; }
.fig-name {
  position: absolute;
  z-index: 2;
  left: 50%;
  bottom: 12px;
  transform: translateX(-50%);
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 700;
  background: rgba(11, 31, 28, 0.6);
  backdrop-filter: blur(6px);
  transition: opacity 0.3s ease;
}
/* Disorot, difokus, atau profilnya sedang dibuka */
.fig:hover,
.fig:focus-visible,
.fig.active { --lift: -8px; z-index: 3; }
.fig:hover img,
.fig:focus-visible img,
.fig.active img { filter: none; }
.fig:hover .panel,
.fig:focus-visible .panel,
.fig.active .panel { transform: scaleY(1); }
.fig:hover .tag,
.fig:focus-visible .tag { opacity: 1; transform: none; }
.fig:hover .fig-name,
.fig:focus-visible .fig-name { opacity: 0; }
.line-up:hover .fig:not(:hover):not(.active) img { filter: grayscale(1) brightness(0.5); }
.fig:focus-visible { outline: 3px solid #ffcf7a; outline-offset: 4px; }

/* ---------- Versi ponsel: kartu digeser ---------- */
.deck, .dots, .hint-mob { display: none; }
@media (max-width: 760px) {
  .team { padding: 26px 0 22px; border-radius: 26px; }
  .team-head { padding: 0 20px; }
  .hint-desk, .line-up { display: none; }
  .hint-mob { display: block; }
  .deck {
    display: flex;
    gap: 14px;
    margin-top: 20px;
    padding: 10px 12% 14px;
    overflow-x: auto;
    scroll-snap-type: x mandatory;
    scrollbar-width: none;
    -webkit-overflow-scrolling: touch;
  }
  .deck::-webkit-scrollbar { display: none; }
  .card-m {
    position: relative;
    flex: 0 0 76%;
    height: 430px;
    padding: 0;
    overflow: hidden;
    border: 1px solid rgba(255, 255, 255, 0.14);
    border-radius: 28px;
    background: linear-gradient(170deg, rgba(255, 255, 255, 0.08), rgba(255, 255, 255, 0.02));
    color: #f3f5ef;
    text-align: left;
    scroll-snap-align: center;
    cursor: pointer;
    transform: scale(0.9);
    opacity: 0.55;
    transition: transform 0.45s cubic-bezier(0.2, 0.8, 0.2, 1), opacity 0.45s ease, border-color 0.45s ease;
    -webkit-tap-highlight-color: transparent;
  }
  .card-m.current { transform: none; opacity: 1; border-color: rgba(255, 207, 122, 0.55); }
  /* Panel oranye minyak naik di belakang anggota yang sedang di tengah */
  .card-panel {
    position: absolute;
    inset: 22% 10% 0;
    border-radius: 22px 22px 0 0;
    background: linear-gradient(170deg, #ffb547, #f08a1c 55%, #c9650e);
    transform: scaleY(0.15);
    transform-origin: bottom;
    opacity: 0.4;
    transition: transform 0.55s cubic-bezier(0.2, 0.8, 0.2, 1), opacity 0.4s ease;
  }
  .card-m.current .card-panel { transform: none; opacity: 1; }
  .card-glow {
    position: absolute;
    inset: auto -20% -30% -20%;
    height: 60%;
    background: radial-gradient(closest-side, rgba(242, 165, 22, 0.45), transparent);
    opacity: 0;
    transition: opacity 0.5s ease;
  }
  .card-m.current .card-glow { opacity: 1; }
  .card-m img {
    position: absolute;
    left: 50%;
    bottom: 0;
    height: 88%;
    width: auto;
    transform: translateX(-50%);
    filter: grayscale(1) brightness(0.75);
    transition: filter 0.5s ease;
  }
  .card-m.current img { filter: none; }
  /* Keterangan kaca di bagian bawah kartu */
  .card-cap {
    position: absolute;
    left: 12px;
    right: 12px;
    bottom: 12px;
    display: grid;
    gap: 3px;
    padding: 12px 14px;
    border-radius: 18px;
    background: rgba(11, 31, 28, 0.62);
    -webkit-backdrop-filter: blur(12px) saturate(160%);
    backdrop-filter: blur(12px) saturate(160%);
    border: 1px solid rgba(255, 255, 255, 0.14);
    transform: translateY(8px);
    opacity: 0;
    transition: opacity 0.35s ease, transform 0.45s cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  .card-m.current .card-cap { opacity: 1; transform: none; }
  .card-cap b { font-size: 17px; font-weight: 800; line-height: 1.2; }
  .card-cap small { font-size: 12px; color: #ffcf7a; }
  .card-cta {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    margin-top: 4px;
    font-size: 12px;
    font-weight: 700;
    color: rgba(243, 245, 239, 0.8);
  }
  .card-m:focus-visible { outline: 3px solid #ffcf7a; outline-offset: 3px; }
  .dots {
    display: flex;
    justify-content: center;
    gap: 8px;
    margin-top: 6px;
  }
  .dot {
    width: 8px;
    height: 8px;
    padding: 0;
    border: 0;
    border-radius: 999px;
    background: rgba(243, 245, 239, 0.3);
    cursor: pointer;
    transition: width 0.3s ease, background 0.3s ease;
  }
  .dot.on { width: 26px; background: #f2a516; }
  .dot:focus-visible { outline: 2px solid #ffcf7a; outline-offset: 3px; }
}

/* ---------- Panel profil ---------- */
.tim-drawer {
  /* Panel dipindah ke <body>, jadi variabel warnanya diulang di sini */
  --oil: #f2a516;
  --oil-deep: #c97a06;
  --teal: #0f766e;
  --glass-border: var(--jk-line);
  /* Tombol dan pil di atas kaca */
  --chip-bg: rgba(255, 255, 255, 0.5);
  --chip-border: rgba(255, 255, 255, 0.85);
  position: fixed;
  inset: 0;
  z-index: 120; /* di atas JelaBot (90), di bawah palet perintah (130) dan notifikasi (140) */
  display: flex;
  justify-content: flex-end;
  /* Lapisan tipis saja, agar halaman di belakang tetap terlihat menembus kaca */
  background: rgba(11, 31, 28, 0.22);
}
.sheet {
  position: relative;
  width: min(640px, 100%);
  height: 100%;
  overflow-y: auto;
  padding: 22px 28px 32px;
  color: var(--jk-ink);
  /* Kaca terang: cahaya minyak dan teal di balik permukaan buram */
  background:
    radial-gradient(420px 320px at 100% 0%, rgba(242, 165, 22, 0.28), transparent 70%),
    radial-gradient(380px 360px at 0% 100%, rgba(15, 118, 110, 0.22), transparent 70%),
    linear-gradient(160deg, rgba(255, 255, 255, 0.72), rgba(255, 255, 255, 0.45));
  backdrop-filter: blur(26px) saturate(170%);
  -webkit-backdrop-filter: blur(26px) saturate(170%);
  border-left: 1px solid rgba(255, 255, 255, 0.75);
  box-shadow: inset 1px 0 0 rgba(255, 255, 255, 0.6), -30px 0 60px -30px rgba(11, 31, 28, 0.45);
}
/* Kaca gelap */
:global(html.dark .tim-drawer .sheet) {
  background:
    radial-gradient(420px 320px at 100% 0%, rgba(242, 165, 22, 0.18), transparent 70%),
    radial-gradient(380px 360px at 0% 100%, rgba(104, 176, 171, 0.18), transparent 70%),
    linear-gradient(160deg, rgba(24, 58, 51, 0.72), rgba(10, 30, 26, 0.6));
  border-left-color: rgba(127, 209, 190, 0.22);
  box-shadow: inset 1px 0 0 rgba(255, 255, 255, 0.08), -30px 0 60px -30px rgba(0, 0, 0, 0.7);
}
/* Tanpa backdrop-filter, kaca dibuat padat agar teks tetap terbaca */
@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
  .sheet { background: var(--jk-tile-solid, #fbfaf5); }
}
.sheet-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 18px;
}
.pager { display: flex; align-items: center; gap: 6px; }
.pager .num { min-width: 44px; text-align: center; font-size: 13px; font-weight: 700; color: var(--jk-ink-3); font-variant-numeric: tabular-nums; }
.icon-btn {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  border: 1px solid var(--chip-border);
  background: var(--chip-bg);
  color: var(--jk-ink);
  cursor: pointer;
  transition: background 0.2s ease, border-color 0.2s ease;
}
.icon-btn:hover { border-color: var(--oil); background: color-mix(in srgb, var(--oil) 14%, transparent); }
.icon-btn:focus-visible { outline: 3px solid var(--oil); outline-offset: 2px; }
.sheet-body {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 190px;
  gap: 22px;
  align-items: start;
}
.head {
  width: 84px;
  height: 84px;
  border-radius: 50%;
  object-fit: cover;
  border: 3px solid var(--oil);
  margin-bottom: 14px;
}
.sheet h3 { margin: 0; font-size: clamp(26px, 3.4vw, 34px); line-height: 1.05; font-weight: 800; letter-spacing: -0.02em; }
.sheet .roles { justify-content: flex-start; }
.bio { margin: 0 0 20px; font-size: 15.5px; line-height: 1.6; color: var(--jk-ink-2); }
.sheet h4 { margin: 0 0 10px; font-size: 13px; font-weight: 800; color: var(--oil-deep); }
:global(html.dark .tim-drawer h4) { color: var(--oil); }
.socials {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.socials a {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  max-width: 100%;
  padding: 7px 13px;
  border-radius: 999px;
  font-size: 13px;
  font-weight: 700;
  color: var(--jk-ink);
  text-decoration: none;
  border: 1px solid var(--jk-line);
  transition: background 0.2s ease, border-color 0.2s ease, transform 0.2s ease;
}
:global(html.dark .tim-drawer) { --chip-bg: rgba(255, 255, 255, 0.06); --chip-border: rgba(127, 209, 190, 0.22); }
.socials a { background: var(--chip-bg); border-color: var(--chip-border); }
.socials a span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.socials a:hover { border-color: var(--oil); background: color-mix(in srgb, var(--oil) 16%, transparent); transform: translateY(-1px); }
.socials a:focus-visible { outline: 3px solid var(--oil); outline-offset: 2px; }
.sheet .work { margin-bottom: 20px; }
.sheet-fig {
  position: sticky;
  top: 0;
  border-radius: 22px;
  overflow: hidden;
  background: linear-gradient(170deg, #ffb547, #f08a1c 55%, #c9650e);
  padding: 18px 10px 0;
}
.sheet-fig img { display: block; width: 100%; height: auto; }

.drawer-enter-active,
.drawer-leave-active { transition: background-color 0.35s ease, backdrop-filter 0.35s ease; }
.drawer-enter-active .sheet,
.drawer-leave-active .sheet { transition: transform 0.45s cubic-bezier(0.2, 0.8, 0.2, 1); }
.drawer-enter-from,
.drawer-leave-to { background-color: transparent; backdrop-filter: blur(0); }
.drawer-enter-from .sheet,
.drawer-leave-to .sheet { transform: translateX(100%); }
.swap-enter-active,
.swap-leave-active { transition: opacity 0.22s ease, transform 0.3s cubic-bezier(0.2, 0.8, 0.2, 1); }
.swap-enter-from { opacity: 0; transform: translateX(16px); }
.swap-leave-to { opacity: 0; transform: translateX(-16px); }

@media (max-width: 600px) {
  .sheet { padding: 18px 18px 28px; }
  .sheet-body { grid-template-columns: 1fr; }
  /* Di ponsel cukup foto wajah; foto seluruh badan sudah terlihat di barisan */
  .sheet-fig { display: none; }
}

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
:global(html.dark .tim-drawer .roles li) { color: #7fd1be; background: rgba(127, 209, 190, 0.1); border-color: rgba(127, 209, 190, 0.22); }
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
:global(html.dark .tim .gh), :global(html.dark .tim-drawer .gh) { background: rgba(255, 255, 255, 0.05); }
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
  .team, .foot, .visi, .misi, .misi li { opacity: 1; transform: none; }
  h1 .line > span { transform: none; }
  .bubbles { display: none; }
}
</style>
