<script setup lang="ts">
import { nextTick, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { apiFetch } from "../lib/api";
import { useAuthStore } from "../stores/auth";
import { Send, X, RotateCcw, ArrowUpRight } from "lucide-vue-next";

interface ChatMessage {
  id: string;
  sender: "user" | "bot";
  text: string;
  time: string;
  suggestions?: string[];
  actionLink?: { label: string; to: string };
}

const router = useRouter();
const auth = useAuthStore();

const isOpen = ref(false);
const hasUnread = ref(true);
const inputText = ref("");
const sending = ref(false);
const messagesEl = ref<HTMLElement | null>(null);

function nowLabel() {
  return new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
}

function createWelcomeMessage(): ChatMessage {
  return {
    id: `welcome-${Date.now()}`,
    sender: "bot",
    text:
      `Halo${auth.actor ? ` **${auth.actor.display_name}**` : ""}! Saya **JelaBot**, asisten sirkular JelantahKu.\n\n` +
      `Saya terhubung langsung ke database PostgreSQL — silakan tanya tarif per liter, cek saldo & poin, promo UMKM, atau hitung estimasi liter Anda!`,
    time: nowLabel(),
    suggestions: [
      "Cek tarif per liter",
      "Hitung 15 liter jelantah",
      "Cek saldo & poin saya",
      "Promo UMKM aktif",
    ],
  };
}

const messages = ref<ChatMessage[]>([createWelcomeMessage()]);

function toggleOpen() {
  isOpen.value = !isOpen.value;
  if (isOpen.value) {
    hasUnread.value = false;
    scrollToBottom();
  }
}

function resetChat() {
  messages.value = [createWelcomeMessage()];
  scrollToBottom();
}

function scrollToBottom() {
  nextTick(() => {
    if (messagesEl.value) {
      messagesEl.value.scrollTo({
        top: messagesEl.value.scrollHeight,
        behavior: "smooth",
      });
    }
  });
}

function formatRichText(raw: string): string {
  const escaped = raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  return escaped
    .replace(/\*\*(.+?)\*\*/g, '<strong class="font-extrabold text-[#1E3526]">$1</strong>')
    .replace(/\*(.+?)\*/g, '<em class="italic">$1</em>')
    .replace(/\n/g, "<br />");
}

async function sendMessage(customText?: string) {
  const text = (customText ?? inputText.value).trim();
  if (!text || sending.value) return;

  inputText.value = "";
  messages.value.push({
    id: `u-${Date.now()}`,
    sender: "user",
    text,
    time: nowLabel(),
  });
  scrollToBottom();

  sending.value = true;
  try {
    const res = await apiFetch<{
      ok: boolean;
      reply: string;
      suggestions?: string[];
      actionLink?: { label: string; to: string };
    }>("/chat", {
      method: "POST",
      body: JSON.stringify({ message: text }),
    });

    messages.value.push({
      id: `b-${Date.now()}`,
      sender: "bot",
      text: res.reply,
      time: nowLabel(),
      suggestions: res.suggestions,
      actionLink: res.actionLink,
    });
  } catch (err: any) {
    messages.value.push({
      id: `e-${Date.now()}`,
      sender: "bot",
      text: `Maaf, koneksi ke server JelaBot terganggu (${err?.message || "coba lagi sebentar"}).`,
      time: nowLabel(),
      suggestions: ["Cek tarif per liter", "Hitung 10 liter jelantah"],
    });
  } finally {
    sending.value = false;
    scrollToBottom();
  }
}

function navigateFromChat(to: string) {
  router.push(to);
  isOpen.value = false;
}

watch(
  () => auth.actor?.id,
  () => {
    if (messages.value.length === 1 && messages.value[0].id.startsWith("welcome-")) {
      messages.value = [createWelcomeMessage()];
    }
  }
);
</script>

<template>
  <div class="fixed right-5 bottom-24 md:right-6 md:bottom-6 z-[90] flex flex-col items-end">
    <!-- Floating Chat Window -->
    <transition name="chat-pop">
      <div
        v-if="isOpen"
        class="mb-4 flex h-[520px] max-h-[78vh] w-[360px] max-w-[calc(100vw-2.5rem)] flex-col overflow-hidden rounded-[32px] border border-[var(--jk-line-strong)] bg-[var(--jk-tile-solid)] shadow-[0_24px_64px_-12px_rgba(18,56,2,0.28)]"
      >
        <!-- Header -->
        <div class="relative overflow-hidden bg-[#1E3526] px-5 py-4 text-white">
          <div class="pointer-events-none absolute -top-10 -right-10 h-28 w-28 rounded-full bg-[#68B0AB]/20 blur-2xl"></div>
          <div class="relative flex items-center justify-between gap-3">
            <div class="flex items-center gap-3">
              <div class="relative flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FBBF24]/15">
                <img src="/images/jelabot.webp" alt="" width="286" height="320" class="h-10 w-auto" />
                <span class="absolute -right-0.5 -bottom-0.5 h-3 w-3 rounded-full border-2 border-[#1E3526] bg-[#8FC0A9] live-pulse-dot"></span>
              </div>
              <div>
                <div class="flex items-center gap-1.5">
                  <span class="text-sm font-extrabold tracking-tight text-white">JelaBot AI</span>
                  <span class="rounded-full bg-[#68B0AB]/20 px-2 py-0.5 text-[10px] font-bold text-[#68B0AB]">
                    Live DB
                  </span>
                </div>
                <p class="text-[11px] text-[#C8D5B9]/85">Asisten Sirkular JelantahKu</p>
              </div>
            </div>

            <div class="flex items-center gap-1">
              <button
                @click="resetChat"
                title="Mulai ulang chat"
                class="rounded-full p-2 text-[#C8D5B9]/80 transition hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <RotateCcw class="h-4 w-4" />
              </button>
              <button
                @click="isOpen = false"
                title="Tutup chat"
                class="rounded-full p-2 text-[#C8D5B9]/80 transition hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X class="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        <!-- Messages Canvas -->
        <div ref="messagesEl" class="flex-1 space-y-3.5 overflow-y-auto bg-[var(--jk-tile-soft)] px-4 py-4">
          <div
            v-for="m in messages"
            :key="m.id"
            class="flex flex-col"
            :class="m.sender === 'user' ? 'items-end' : 'items-start'"
          >
            <div
              class="max-w-[86%] rounded-2xl px-4 py-3 text-xs leading-relaxed shadow-xs"
              :class="
                m.sender === 'user'
                  ? 'rounded-br-md bg-[#1E3526] text-white font-medium'
                  : 'rounded-bl-md border border-[var(--jk-line)] bg-[var(--jk-tile-solid)] text-[var(--jk-ink)]'
              "
            >
              <div v-if="m.sender === 'bot'" v-html="formatRichText(m.text)"></div>
              <div v-else>{{ m.text }}</div>

              <!-- Optional Action CTA inside Bot Bubble -->
              <button
                v-if="m.actionLink"
                @click="navigateFromChat(m.actionLink.to)"
                class="mt-3 inline-flex items-center gap-1 rounded-full bg-[#68B0AB] px-3.5 py-1.5 text-[11px] font-extrabold text-[#1E3526] transition hover:scale-[1.03] hover:bg-[#4A7C59] cursor-pointer"
              >
                {{ m.actionLink.label }}
                <ArrowUpRight class="h-3.5 w-3.5" />
              </button>
            </div>

            <span class="mt-1 px-1 text-[10px] text-slate-400">{{ m.time }}</span>

            <!-- Quick Suggestion Chips -->
            <div
              v-if="m.sender === 'bot' && m.suggestions?.length && m.id === messages[messages.length - 1].id"
              class="mt-2 flex flex-wrap gap-1.5"
            >
              <button
                v-for="s in m.suggestions"
                :key="s"
                @click="sendMessage(s)"
                class="rounded-full border border-[#1E3526]/15 bg-[#C8D5B9]/70 px-3 py-1 text-[11px] font-bold text-[#1E3526] transition hover:border-[#68B0AB] hover:bg-[#68B0AB] cursor-pointer"
              >
                {{ s }}
              </button>
            </div>
          </div>

          <!-- Typing Indicator -->
          <div v-if="sending" class="flex items-start">
            <div class="flex items-center gap-1.5 rounded-2xl rounded-bl-md border border-slate-200/80 bg-white px-4 py-3 shadow-xs">
              <span class="h-2 w-2 rounded-full bg-[#1E3526] animate-bounce [animation-delay:-0.3s]"></span>
              <span class="h-2 w-2 rounded-full bg-[#68B0AB] animate-bounce [animation-delay:-0.15s]"></span>
              <span class="h-2 w-2 rounded-full bg-[#68B0AB] animate-bounce"></span>
            </div>
          </div>
        </div>

        <!-- Input Bar -->
        <form
          @submit.prevent="sendMessage()"
          class="flex items-center gap-2 border-t border-[var(--jk-line)] bg-[var(--jk-tile-solid)] px-3.5 py-3"
        >
          <input
            v-model="inputText"
            type="text"
            placeholder="Tanya tarif, saldo, atau 15 liter..."
            class="flex-1 rounded-full border border-[var(--jk-line-strong)] bg-[var(--jk-input-bg)] px-4 py-2 text-xs text-[var(--jk-ink)] outline-none transition focus:border-[#68B0AB]"
          />
          <button
            type="submit"
            :disabled="!inputText.trim() || sending"
            class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#68B0AB] text-[#1E3526] shadow-sm transition hover:scale-105 hover:bg-[#4A7C59] active:scale-95 disabled:opacity-45 cursor-pointer"
            aria-label="Kirim pesan"
          >
            <Send class="h-4 w-4" />
          </button>
        </form>
      </div>
    </transition>

    <!-- Super Cool Bottom-Right Floating Chat Logo Button -->
    <div class="group relative flex items-center gap-2.5">
      <!-- Hover Tooltip Pill -->
      <div
        v-if="!isOpen"
        class="pointer-events-none hidden items-center gap-1.5 rounded-full border border-[#8FC0A9] bg-[var(--jk-tile-solid)] px-3.5 py-2 text-xs font-extrabold text-[var(--jk-ink)] shadow-lg transition-all duration-300 group-hover:-translate-x-1 sm:flex"
      >
        <span class="h-2 w-2 rounded-full bg-[#F59E0B]"></span>
        <span>Tanya JelaBot</span>
      </div>

      <button
        @click="toggleOpen"
        :aria-label="isOpen ? 'Tutup Chat JelaBot' : 'Buka Chat JelaBot'"
        class="jelabot-btn relative cursor-pointer"
        :class="{ 'is-open': isOpen }"
      >
        <!-- Unread Badge -->
        <span
          v-if="hasUnread && !isOpen"
          class="absolute top-0 right-0 z-10 flex h-5 w-5 items-center justify-center rounded-full bg-[#FBBF24] text-[10px] font-black text-[#1E3526] shadow-md ring-2 ring-[#FAF3DD]"
        >
          1
        </span>

        <span v-if="isOpen" class="jelabot-close">
          <X class="h-6 w-6" />
        </span>
        <template v-else>
          <!-- Bayangan di lantai, menyusut saat maskot melompat -->
          <span class="jelabot-shadow" aria-hidden="true"></span>
          <img
            class="jelabot-mascot"
            src="/images/jelabot.webp"
            width="286"
            height="320"
            alt=""
            draggable="false"
          />
        </template>
      </button>
    </div>
  </div>
</template>

<style scoped>
/* ---------- Maskot JelaBot ---------- */
.jelabot-btn {
  display: grid;
  place-items: end center;
  width: 72px;
  height: 80px;
  padding: 0;
  border: 0;
  background: none;
  -webkit-tap-highlight-color: transparent;
}
.jelabot-mascot {
  position: relative;
  width: 68px;
  height: auto;
  transform-origin: 50% 100%;
  filter: drop-shadow(0 6px 10px rgba(15, 46, 42, 0.35));
  user-select: none;
  /* Melayang pelan, lalu sesekali menyapa (bergoyang) */
  animation:
    jb-float 3.2s ease-in-out infinite,
    jb-hello 7s ease-in-out 1.5s infinite;
}
.jelabot-shadow {
  position: absolute;
  bottom: 0;
  left: 50%;
  width: 44px;
  height: 8px;
  margin-left: -22px;
  border-radius: 50%;
  background: radial-gradient(closest-side, rgba(15, 46, 42, 0.35), transparent);
  animation: jb-shadow 3.2s ease-in-out infinite;
}
@keyframes jb-float {
  0%, 100% { translate: 0 0; }
  50% { translate: 0 -6px; }
}
@keyframes jb-shadow {
  0%, 100% { transform: scaleX(1); opacity: 1; }
  50% { transform: scaleX(0.75); opacity: 0.6; }
}
@keyframes jb-hello {
  0%, 82%, 100% { rotate: 0deg; scale: 1; }
  85% { rotate: -8deg; scale: 1.04 0.97; }
  88% { rotate: 7deg; }
  91% { rotate: -5deg; }
  94% { rotate: 3deg; }
  97% { rotate: 0deg; scale: 1; }
}
/* Disorot: melompat kecil */
.jelabot-btn:hover .jelabot-mascot,
.jelabot-btn:focus-visible .jelabot-mascot {
  animation: jb-hop 0.6s cubic-bezier(0.3, 1.5, 0.5, 1);
}
@keyframes jb-hop {
  0% { translate: 0 0; scale: 1; }
  30% { translate: 0 2px; scale: 1.08 0.9; }
  65% { translate: 0 -12px; scale: 0.95 1.06; }
  100% { translate: 0 0; scale: 1; }
}
.jelabot-btn:active .jelabot-mascot { scale: 0.94; }
.jelabot-btn:focus-visible { outline: 3px solid #fbbf24; outline-offset: 2px; border-radius: 18px; }
.jelabot-close {
  display: grid;
  place-items: center;
  width: 56px;
  height: 56px;
  margin-bottom: 4px;
  border-radius: 50%;
  color: #fde047;
  background: linear-gradient(135deg, #213c2b, #4a7c59);
  box-shadow: 0 14px 30px -8px rgba(30, 53, 38, 0.5);
  transition: transform 0.2s ease;
}
.jelabot-btn:hover .jelabot-close { transform: rotate(90deg); }
@media (prefers-reduced-motion: reduce) {
  .jelabot-mascot, .jelabot-shadow { animation: none !important; }
}

.chat-pop-enter-active,
.chat-pop-leave-active {
  transition:
    opacity 0.25s ease,
    transform 0.32s cubic-bezier(0.16, 1, 0.3, 1);
  transform-origin: bottom right;
}
.chat-pop-enter-from,
.chat-pop-leave-to {
  opacity: 0;
  transform: translateY(16px) scale(0.92);
}
</style>
