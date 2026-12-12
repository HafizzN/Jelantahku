<script setup lang="ts">
import { ref } from "vue";
import { Download, X, Check, Award, Copy } from "lucide-vue-next";
import { useToastStore } from "../stores/toast";

const toast = useToastStore();

const props = defineProps<{
  open: boolean;
  displayName: string;
  roleLabel: string;
  orgName?: string | null;
  primaryMetricLabel: string;
  primaryMetricValue: string;
  secondaryMetricLabel: string;
  secondaryMetricValue: string;
}>();

const emit = defineEmits<{ (e: "close"): void }>();
const copied = ref(false);
const downloaded = ref(false);

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function downloadPng() {
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 630;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Forest Green Premium Background
  const grad = ctx.createLinearGradient(0, 0, 1200, 630);
  grad.addColorStop(0, "#1E3526");
  grad.addColorStop(0.6, "#4A7C59");
  grad.addColorStop(1, "#16291D");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1200, 630);

  // Subtle decorative botanical circles
  ctx.fillStyle = "rgba(104, 176, 171, 0.2)";
  ctx.beginPath();
  ctx.arc(1060, 110, 210, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(120, 560, 160, 0, Math.PI * 2);
  ctx.fill();

  // Inner subtle border
  ctx.strokeStyle = "rgba(143, 192, 169, 0.45)";
  ctx.lineWidth = 3;
  roundRect(ctx, 32, 32, 1136, 566, 36);
  ctx.stroke();

  // Top Pill Badge
  ctx.fillStyle = "#8FC0A9";
  roundRect(ctx, 76, 74, 340, 44, 22);
  ctx.fill();
  ctx.fillStyle = "#16291D";
  ctx.font = "700 17px 'Plus Jakarta Sans', sans-serif";
  ctx.fillText("SERTIFIKAT DAMPAK SIRKULAR", 104, 102);

  // Brand top right
  ctx.fillStyle = "#FAF3DD";
  ctx.font = "800 30px 'Plus Jakarta Sans', sans-serif";
  ctx.textAlign = "right";
  ctx.fillText("JelantahKu", 1124, 105);
  ctx.font = "600 15px 'Plus Jakarta Sans', sans-serif";
  ctx.fillStyle = "rgba(200, 213, 185, 0.85)";
  ctx.fillText("Ekonomi Sirkular Kota Padang", 1124, 128);
  ctx.textAlign = "left";

  // Name & Role
  ctx.fillStyle = "#FAF3DD";
  ctx.font = "800 50px 'Plus Jakarta Sans', sans-serif";
  ctx.fillText(props.displayName.slice(0, 32), 76, 225);

  ctx.fillStyle = "#8FC0A9";
  ctx.font = "700 24px 'Plus Jakarta Sans', sans-serif";
  const roleText = props.orgName ? `${props.roleLabel} · ${props.orgName}` : props.roleLabel;
  ctx.fillText(roleText.slice(0, 56), 76, 268);

  // Two Metric Cards
  ctx.fillStyle = "rgba(250, 243, 221, 0.1)";
  roundRect(ctx, 76, 320, 495, 165, 26);
  ctx.fill();
  roundRect(ctx, 605, 320, 519, 165, 26);
  ctx.fill();

  ctx.fillStyle = "#C8D5B9";
  ctx.font = "600 18px 'Plus Jakarta Sans', sans-serif";
  ctx.fillText(props.primaryMetricLabel, 110, 368);
  ctx.fillText(props.secondaryMetricLabel, 639, 368);

  ctx.fillStyle = "#8FC0A9";
  ctx.font = "800 46px 'Plus Jakarta Sans', sans-serif";
  ctx.fillText(props.primaryMetricValue, 110, 438);
  ctx.fillStyle = "#FAF3DD";
  ctx.fillText(props.secondaryMetricValue, 639, 438);

  // Footer verification line
  ctx.fillStyle = "rgba(200, 213, 185, 0.85)";
  ctx.font = "500 16px 'Plus Jakarta Sans', sans-serif";
  const today = new Date().toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
  ctx.fillText(`Terverifikasi otomatis dari buku besar JelantahKu · ${today}`, 76, 550);

  const link = document.createElement("a");
  link.download = `jelantahku-dampak-${props.roleLabel.toLowerCase().replace(/\s+/g, "-")}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
  downloaded.value = true;
  toast.show("Sertifikat HD PNG berhasil diunduh!", {
    detail: "Siap dibagikan ke WhatsApp, Instagram, atau LinkedIn.",
    variant: "success",
    celebrate: true,
  });
  setTimeout(() => (downloaded.value = false), 2500);
}

async function copySummary() {
  const text = `🌿 Dampak Sirkular saya di JelantahKu (${props.roleLabel}):\n• ${props.primaryMetricLabel}: ${props.primaryMetricValue}\n• ${props.secondaryMetricLabel}: ${props.secondaryMetricValue}\nYuk setor minyak jelantah jadi Rupiah, Green Points & Biofuel!`;
  try {
    await navigator.clipboard.writeText(text);
    copied.value = true;
    toast.show("Ringkasan dampak disalin!", { variant: "info" });
    setTimeout(() => (copied.value = false), 2200);
  } catch {
    // ignore clipboard errors
  }
}
</script>

<template>
  <transition name="page">
    <div
      v-if="open"
      class="fixed inset-0 z-[130] flex items-center justify-center bg-[#1E3526]/55 p-4"
      @click.self="emit('close')"
    >
      <div class="w-full max-w-2xl overflow-hidden rounded-[32px] bg-white p-6 shadow-2xl">
        <div class="mb-4 flex items-center justify-between">
          <div class="flex items-center gap-2">
            <Award class="h-5 w-5 text-[#68B0AB]" />
            <h3 class="text-base font-extrabold text-[#1E3526]">Kartu Dampak Sirkular Siap Bagikan</h3>
          </div>
          <button @click="emit('close')" class="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer">
            <X class="h-5 w-5" />
          </button>
        </div>

        <!-- Live Certificate Preview -->
        <div class="wise-card-forest rounded-[28px] p-6 sm:p-7 border-2 border-[#68B0AB]/40">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="rounded-full bg-[#68B0AB] px-3.5 py-1 text-[10px] font-black uppercase tracking-wider text-[#1E3526]">
              Sertifikat Dampak Sirkular
            </span>
            <span class="text-sm font-extrabold text-[#C8D5B9]">JelantahKu</span>
          </div>

          <div class="mt-5">
            <div class="text-2xl font-extrabold text-white">{{ displayName }}</div>
            <div class="mt-0.5 text-xs font-bold text-[#68B0AB]">
              {{ roleLabel }}<template v-if="orgName"> · {{ orgName }}</template>
            </div>
          </div>

          <div class="mt-5 grid gap-3 sm:grid-cols-2">
            <div class="rounded-2xl bg-white/10 p-4">
              <div class="text-[11px] text-[#C8D5B9]">{{ primaryMetricLabel }}</div>
              <div class="mt-1 text-2xl font-extrabold text-[#68B0AB]">{{ primaryMetricValue }}</div>
            </div>
            <div class="rounded-2xl bg-white/10 p-4">
              <div class="text-[11px] text-[#C8D5B9]">{{ secondaryMetricLabel }}</div>
              <div class="mt-1 text-2xl font-extrabold text-white">{{ secondaryMetricValue }}</div>
            </div>
          </div>

          <div class="mt-5 text-[11px] text-[#C8D5B9]/75">
            Terverifikasi langsung dari buku besar PostgreSQL JelantahKu · Siap bagikan ke WA / IG / LinkedIn
          </div>
        </div>

        <!-- Actions -->
        <div class="mt-5 flex flex-wrap items-center justify-end gap-2.5">
          <button
            @click="copySummary"
            class="flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-[#1E3526] transition hover:bg-[#C8D5B9] cursor-pointer"
          >
            <Check v-if="copied" class="h-4 w-4 text-[#68B0AB]" />
            <Copy v-else class="h-4 w-4" />
            {{ copied ? "Teks Tersalin!" : "Salin Ringkasan Teks" }}
          </button>

          <button
            @click="downloadPng"
            class="btn-lime flex items-center gap-2 px-5 py-2.5 text-xs cursor-pointer"
          >
            <Check v-if="downloaded" class="h-4 w-4" />
            <Download v-else class="h-4 w-4" />
            {{ downloaded ? "PNG Terunduh!" : "Unduh Sertifikat HD (PNG)" }}
          </button>
        </div>
      </div>
    </div>
  </transition>
</template>
