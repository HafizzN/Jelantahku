<script setup lang="ts">
import { nextTick, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { apiFetch } from "../lib/api";
import { useAuthStore } from "../stores/auth";
import { Send, X, Sparkles, RotateCcw, ArrowUpRight } from "lucide-vue-next";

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
    .replace(/\*\*(.+?)\*\*/g, '<strong class="font-extrabold text-[#123802]">$1</strong>')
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
  <div class="fixed right-5 bottom-5 z-[90] flex flex-col items-end">
    <!-- Floating Chat Window -->
    <transition name="chat-pop">
      <div
        v-if="isOpen"
        class="mb-4 flex h-[520px] max-h-[78vh] w-[360px] max-w-[calc(100vw-2.5rem)] flex-col overflow-hidden rounded-[32px] border border-[#123802]/12 bg-white shadow-[0_24px_64px_-12px_rgba(18,56,2,0.28)]"
      >
        <!-- Header -->
        <div class="relative overflow-hidden bg-[#123802] px-5 py-4 text-white">
          <div class="pointer-events-none absolute -top-10 -right-10 h-28 w-28 rounded-full bg-[#82eb34]/20 blur-2xl"></div>
          <div class="relative flex items-center justify-between gap-3">
            <div class="flex items-center gap-3">
              <!-- Custom Mini JelaBot Emblem -->
              <div class="relative flex h-11 w-11 items-center justify-center rounded-2xl bg-[#82eb34] text-[#123802] shadow-md">
                <svg width="26" height="26" viewBox="0 0 48 48" fill="none" aria-hidden="true">
                  <path
                    d="M24 8C24 8 13 20 13 28C13 34.075 17.925 39 24 39C30.075 39 35 34.075 35 28C35 20 24 8 24 8Z"
                    fill="#123802"
                  />
                  <circle cx="20" cy="27" r="2.3" fill="#82eb34" />
                  <circle cx="28" cy="27" r="2.3" fill="#82eb34" />
                  <path d="M20.5 32C21.8 33.4 26.2 33.4 27.5 32" stroke="#82eb34" stroke-width="2.2" stroke-linecap="round" />
                </svg>
                <span class="absolute -right-0.5 -bottom-0.5 h-3 w-3 rounded-full border-2 border-[#123802] bg-[#82eb34] live-pulse-dot"></span>
              </div>
              <div>
                <div class="flex items-center gap-1.5">
                  <span class="text-sm font-extrabold tracking-tight text-white">JelaBot AI</span>
                  <span class="rounded-full bg-[#82eb34]/20 px-2 py-0.5 text-[10px] font-bold text-[#82eb34]">
                    Live DB
                  </span>
                </div>
                <p class="text-[11px] text-[#def7cd]/85">Asisten Sirkular JelantahKu</p>
              </div>
            </div>

            <div class="flex items-center gap-1">
              <button
                @click="resetChat"
                title="Mulai ulang chat"
                class="rounded-full p-2 text-[#def7cd]/80 transition hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <RotateCcw class="h-4 w-4" />
              </button>
              <button
                @click="isOpen = false"
                title="Tutup chat"
                class="rounded-full p-2 text-[#def7cd]/80 transition hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X class="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        <!-- Messages Canvas -->
        <div ref="messagesEl" class="flex-1 space-y-3.5 overflow-y-auto bg-[#f8fdf5] px-4 py-4">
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
                  ? 'rounded-br-md bg-[#123802] text-white font-medium'
                  : 'rounded-bl-md border border-slate-200/80 bg-white text-[#0e0f0c]'
              "
            >
              <div v-if="m.sender === 'bot'" v-html="formatRichText(m.text)"></div>
              <div v-else>{{ m.text }}</div>

              <!-- Optional Action CTA inside Bot Bubble -->
              <button
                v-if="m.actionLink"
                @click="navigateFromChat(m.actionLink.to)"
                class="mt-3 inline-flex items-center gap-1 rounded-full bg-[#82eb34] px-3.5 py-1.5 text-[11px] font-extrabold text-[#123802] transition hover:scale-[1.03] hover:bg-[#72de24] cursor-pointer"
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
                class="rounded-full border border-[#123802]/15 bg-[#def7cd]/70 px-3 py-1 text-[11px] font-bold text-[#123802] transition hover:border-[#82eb34] hover:bg-[#82eb34] cursor-pointer"
              >
                {{ s }}
              </button>
            </div>
          </div>

          <!-- Typing Indicator -->
          <div v-if="sending" class="flex items-start">
            <div class="flex items-center gap-1.5 rounded-2xl rounded-bl-md border border-slate-200/80 bg-white px-4 py-3 shadow-xs">
              <span class="h-2 w-2 rounded-full bg-[#123802] animate-bounce [animation-delay:-0.3s]"></span>
              <span class="h-2 w-2 rounded-full bg-[#207505] animate-bounce [animation-delay:-0.15s]"></span>
              <span class="h-2 w-2 rounded-full bg-[#82eb34] animate-bounce"></span>
            </div>
          </div>
        </div>

        <!-- Input Bar -->
        <form
          @submit.prevent="sendMessage()"
          class="flex items-center gap-2 border-t border-slate-200 bg-white px-3.5 py-3"
        >
          <input
            v-model="inputText"
            type="text"
            placeholder="Tanya tarif, saldo, atau 15 liter..."
            class="flex-1 rounded-full border border-slate-200 bg-[#f8fdf5] px-4 py-2 text-xs text-[#0e0f0c] outline-none transition focus:border-[#123802] focus:bg-white"
          />
          <button
            type="submit"
            :disabled="!inputText.trim() || sending"
            class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#82eb34] text-[#123802] shadow-sm transition hover:scale-105 hover:bg-[#72de24] active:scale-95 disabled:opacity-45 cursor-pointer"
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
        class="pointer-events-none hidden items-center gap-1.5 rounded-full border border-[#123802]/12 bg-white px-3.5 py-2 text-xs font-extrabold text-[#123802] shadow-lg transition-all duration-300 group-hover:-translate-x-1 sm:flex"
      >
        <Sparkles class="h-3.5 w-3.5 text-[#207505]" />
        <span>Tanya JelaBot</span>
      </div>

      <button
        @click="toggleOpen"
        aria-label="Buka Chat JelaBot"
        class="relative flex h-16 w-16 items-center justify-center rounded-[22px] bg-[#123802] text-[#82eb34] shadow-[0_14px_34px_-6px_rgba(18,56,2,0.45)] ring-4 ring-[#82eb34]/35 transition-all duration-300 hover:scale-110 hover:rotate-3 hover:ring-[#82eb34]/65 active:scale-95 cursor-pointer"
      >
        <!-- Animated Outer Lime Glow Ring -->
        <span
          v-if="!isOpen"
          class="pointer-events-none absolute inset-0 rounded-[22px] border-2 border-[#82eb34] animate-ping opacity-25"
        ></span>

        <!-- Unread Badge -->
        <span
          v-if="hasUnread && !isOpen"
          class="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#82eb34] text-[10px] font-black text-[#123802] shadow-md ring-2 ring-white"
        >
          1
        </span>

        <!-- Custom JelantahKu Chat Mascot Logo SVG -->
        <X v-if="isOpen" class="h-7 w-7 text-[#82eb34] transition-transform duration-200" />
        <svg v-else width="36" height="36" viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="chat-logo-lime" x1="8" y1="6" x2="40" y2="42" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="#a8f568" />
              <stop offset="60%" stop-color="#82eb34" />
              <stop offset="100%" stop-color="#4ade80" />
            </linearGradient>
          </defs>
          <!-- Chat Bubble Orbit -->
          <path
            d="M24 6C13.5 6 6 13 6 22.5C6 27.3 8.1 31.6 11.6 34.5L9.5 41.5L17.2 38.6C19.3 39.2 21.6 39.5 24 39.5C34.5 39.5 42 32.5 42 22.5C42 13 34.5 6 24 6Z"
            fill="url(#chat-logo-lime)"
          />
          <!-- Friendly Droplet Face inside Chat Bubble -->
          <path
            d="M24 12.5C24 12.5 16.8 20.5 16.8 25.6C16.8 29.6 20 32.8 24 32.8C28 32.8 31.2 29.6 31.2 25.6C31.2 20.5 24 12.5 24 12.5Z"
            fill="#123802"
          />
          <circle cx="21.4" cy="25" r="1.5" fill="#82eb34" />
          <circle cx="26.6" cy="25" r="1.5" fill="#82eb34" />
          <path d="M21.8 28.4C22.8 29.4 25.2 29.4 26.2 28.4" stroke="#82eb34" stroke-width="1.6" stroke-linecap="round" />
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
