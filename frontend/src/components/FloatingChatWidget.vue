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
              <!-- Custom Golden-Oil JelaBot Emblem -->
              <div class="relative flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#FDE047] via-[#FBBF24] to-[#D97706] shadow-md">
                <svg width="24" height="24" viewBox="0 0 48 48" fill="none" aria-hidden="true">
                  <path
                    d="M24 7C24 7 13 19.5 13 27.8C13 33.9 17.9 38.8 24 38.8C30.1 38.8 35 33.9 35 27.8C35 19.5 24 7 24 7Z"
                    fill="#1E3526"
                  />
                  <circle cx="20" cy="27" r="2.2" fill="#FDE047" />
                  <circle cx="28" cy="27" r="2.2" fill="#FDE047" />
                  <path d="M20.5 31.8C21.8 33.2 26.2 33.2 27.5 31.8" stroke="#FDE047" stroke-width="2.2" stroke-linecap="round" />
                </svg>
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
        aria-label="Buka Chat JelaBot"
        class="relative flex h-16 w-16 items-center justify-center rounded-[22px] bg-gradient-to-br from-[#213C2B] via-[#315B40] to-[#4A7C59] text-[#FAF3DD] shadow-[0_16px_36px_-6px_rgba(30,53,38,0.48)] ring-4 ring-[#8FC0A9]/55 transition-all duration-300 hover:scale-110 hover:rotate-3 hover:ring-[#FBBF24]/75 active:scale-95 cursor-pointer"
      >
        <!-- Animated Outer Glow Ring -->
        <span
          v-if="!isOpen"
          class="pointer-events-none absolute inset-0 rounded-[22px] border-2 border-[#FBBF24] animate-ping opacity-25"
        ></span>

        <!-- Unread Badge -->
        <span
          v-if="hasUnread && !isOpen"
          class="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#FBBF24] text-[10px] font-black text-[#1E3526] shadow-md ring-2 ring-[#FAF3DD]"
        >
          1
        </span>

        <!-- Bespoke Golden Oil-Droplet Chat Mascot -->
        <X v-if="isOpen" class="h-7 w-7 text-[#FDE047]" />
        <svg v-else width="36" height="36" viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="jelabot-gold-oil" x1="10" y1="8" x2="38" y2="40" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="#FEF08A" />
              <stop offset="45%" stop-color="#FBBF24" />
              <stop offset="100%" stop-color="#D97706" />
            </linearGradient>
          </defs>
          <path
            d="M24 7C14 7 6.8 13.6 6.8 22.4C6.8 27 8.9 31.1 12.2 33.9L10.2 40.8L17.6 38C19.6 38.6 21.8 38.9 24 38.9C34 38.9 41.2 32.3 41.2 22.4C41.2 13.6 34 7 24 7Z"
            fill="url(#jelabot-gold-oil)"
          />
          <path
            d="M24 12.8C24 12.8 17.2 20.4 17.2 25.3C17.2 29.1 20.2 32.1 24 32.1C27.8 32.1 30.8 29.1 30.8 25.3C30.8 20.4 24 12.8 24 12.8Z"
            fill="#1E3526"
          />
          <circle cx="21.5" cy="24.8" r="1.5" fill="#FDE047" />
          <circle cx="26.5" cy="24.8" r="1.5" fill="#FDE047" />
          <path d="M21.8 28.1C22.8 29.1 25.2 29.1 26.2 28.1" stroke="#FDE047" stroke-width="1.6" stroke-linecap="round" />
        </svg>
      </button>
    </div>
  </div>
</template>

<style scoped>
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
