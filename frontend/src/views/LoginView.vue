<script setup lang="ts">
import { ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useAuthStore } from "../stores/auth";
import { useUiStore } from "../stores/ui";
import BrandLogo from "../components/BrandLogo.vue";
import AppIcon from "../components/AppIcon.vue";
import { Lock, Mail, User, Building2, ShieldCheck } from "lucide-vue-next";

const auth = useAuthStore();
const ui = useUiStore();
const route = useRoute();
const router = useRouter();

const mode = ref<"login" | "register">(route.query.mode === "register" ? "register" : "login");

watch(
  () => route.query.mode,
  (m) => {
    mode.value = m === "register" ? "register" : "login";
  }
);
const email = ref("");
const password = ref("");
const displayName = ref("");
const accountType = ref<"household" | "culinary" | "merchant" | "processor">("household");
const orgName = ref("");

const busy = ref(false);
const error = ref("");

async function handleSubmit() {
  busy.value = true;
  error.value = "";
  try {
    if (mode.value === "login") {
      await auth.login(email.value, password.value);
    } else {
      await auth.register({
        displayName: displayName.value,
        email: email.value,
        password: password.value,
        accountType: accountType.value,
        orgName: accountType.value === "household" ? undefined : orgName.value,
      });
    }
    ui.triggerOilSpill();
    router.push("/dashboard");
  } catch (err: any) {
    error.value = err?.message || "Email atau kata sandi tidak sesuai";
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div class="mx-auto max-w-[1060px] py-2">
    <div class="grid overflow-hidden rounded-[32px] border border-[var(--jk-tile-border)] bg-[var(--jk-tile-solid)] shadow-xl lg:grid-cols-12">
      <!-- Left Brand & Value Panel -->
      <div class="wise-card-forest flex flex-col justify-between p-8 sm:p-10 lg:col-span-5">
        <div>
          <div class="inline-flex rounded-2xl bg-white px-3.5 py-2 shadow-sm">
            <BrandLogo :size="36" />
          </div>

          <h2 class="mt-8 text-2xl font-extrabold leading-snug text-white sm:text-3xl">
            Ubah minyak jelantah jadi <span class="text-[#68B0AB]">nilai nyata</span> setiap hari.
          </h2>
          <p class="mt-3 text-sm leading-relaxed text-[#C8D5B9]/85">
            Satu akun terintegrasi untuk penyetor rumah tangga, UMKM kuliner, merchant mitra, petugas lapangan, hingga pengelola operasional.
          </p>

          <div class="mt-7 space-y-3.5 text-xs font-semibold text-[#C8D5B9]">
            <div class="flex items-center gap-3">
              <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/95">
                <AppIcon name="water" :size="22" />
              </div>
              <span>Pengukuran volumetrik akurat langsung dalam liter</span>
            </div>
            <div class="flex items-center gap-3">
              <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/95">
                <AppIcon name="gift" :size="22" />
              </div>
              <span>Insentif ganda: Saldo Rupiah &amp; Green Points UMKM</span>
            </div>
            <div class="flex items-center gap-3">
              <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/95">
                <AppIcon name="environment" :size="22" />
              </div>
              <span>Terlacak penuh hingga pengolahan energi biofuel</span>
            </div>
          </div>
        </div>

        <div class="mt-10 flex items-center gap-2 border-t border-white/15 pt-5 text-[11px] text-[#C8D5B9]/75">
          <ShieldCheck class="h-4 w-4 text-[#68B0AB]" />
          <span>Dilindungi enkripsi kata sandi &amp; autentikasi JWT aman</span>
        </div>
      </div>

      <!-- Right Auth Form -->
      <div class="p-7 sm:p-10 lg:col-span-7 text-[var(--jk-ink)]">
        <div class="mb-6 flex items-center gap-1.5 rounded-full border border-[var(--jk-line)] bg-[var(--jk-tile-soft)] p-1.5">
          <button
            type="button"
            @click="mode = 'login'; error = ''"
            class="flex-1 rounded-full py-2.5 text-xs font-extrabold transition cursor-pointer"
            :class="mode === 'login' ? 'bg-[#0F2E2A] text-[#FBBF24] shadow-xs' : 'text-[var(--jk-ink-2)] hover:text-[var(--jk-ink)]'"
          >
            Masuk Akun
          </button>
          <button
            type="button"
            @click="mode = 'register'; error = ''"
            class="flex-1 rounded-full py-2.5 text-xs font-extrabold transition cursor-pointer"
            :class="mode === 'register' ? 'bg-[#0F2E2A] text-[#FBBF24] shadow-xs' : 'text-[var(--jk-ink-2)] hover:text-[var(--jk-ink)]'"
          >
            Daftar Baru
          </button>
        </div>

        <h1 class="text-2xl font-extrabold text-[var(--jk-ink)]">
          {{ mode === "login" ? "Selamat Datang Kembali" : "Buat Akun JelantahKu" }}
        </h1>
        <p class="mt-1 text-xs text-[var(--jk-ink-3)]">
          {{
            mode === "login"
              ? "Masukkan email dan kata sandi terdaftar untuk mengakses dashboard Anda."
              : "Daftar gratis untuk mulai menyetor jelantah atau bergabung sebagai mitra."
          }}
        </p>

        <div v-if="error" class="mt-4 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-semibold text-rose-800">
          {{ error }}
        </div>

        <form @submit.prevent="handleSubmit" class="mt-6 space-y-4">
          <div v-if="mode === 'register'">
            <label class="mb-1.5 block text-xs font-bold text-[#1E3526]">Nama Lengkap</label>
            <div class="relative">
              <User class="absolute top-3 left-3.5 h-4 w-4 text-slate-400" />
              <input
                v-model="displayName"
                required
                placeholder="Contoh: Budi Santoso"
                class="w-full rounded-2xl border border-slate-300 bg-white py-2.5 pr-4 pl-10 text-sm text-[#1E3526] outline-none focus:border-[#1E3526]"
              />
            </div>
          </div>

          <div>
            <label class="mb-1.5 block text-xs font-bold text-[#1E3526]">Alamat Email</label>
            <div class="relative">
              <Mail class="absolute top-3 left-3.5 h-4 w-4 text-slate-400" />
              <input
                v-model="email"
                type="email"
                required
                autocomplete="email"
                placeholder="nama@email.com"
                class="w-full rounded-2xl border border-slate-300 bg-white py-2.5 pr-4 pl-10 text-sm text-[#1E3526] outline-none focus:border-[#1E3526]"
              />
            </div>
          </div>

          <div>
            <label class="mb-1.5 block text-xs font-bold text-[#1E3526]">Kata Sandi</label>
            <div class="relative">
              <Lock class="absolute top-3 left-3.5 h-4 w-4 text-slate-400" />
              <input
                v-model="password"
                type="password"
                required
                minlength="8"
                autocomplete="current-password"
                placeholder="Minimal 8 karakter"
                class="w-full rounded-2xl border border-slate-300 bg-white py-2.5 pr-4 pl-10 text-sm text-[#1E3526] outline-none focus:border-[#1E3526]"
              />
            </div>
          </div>

          <template v-if="mode === 'register'">
            <div>
              <label class="mb-1.5 block text-xs font-bold text-[#1E3526]">Peran / Jenis Akun</label>
              <select
                v-model="accountType"
                class="w-full rounded-2xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#1E3526]"
              >
                <option value="household">Penyetor Rumah Tangga</option>
                <option value="culinary">UMKM Kuliner</option>
                <option value="merchant">Merchant Mitra UMKM</option>
                <option value="processor">Fasilitas Pengolah Biofuel</option>
              </select>
            </div>
            <div v-if="accountType !== 'household'">
              <label class="mb-1.5 block text-xs font-bold text-[#1E3526]">Nama Usaha / Organisasi</label>
              <div class="relative">
                <Building2 class="absolute top-3 left-3.5 h-4 w-4 text-slate-400" />
                <input
                  v-model="orgName"
                  required
                  placeholder="Contoh: RM Minang Sejahtera"
                  class="w-full rounded-2xl border border-slate-300 bg-white py-2.5 pr-4 pl-10 text-sm text-[#1E3526]"
                />
              </div>
            </div>
          </template>

          <button
            type="submit"
            :disabled="busy"
            class="btn-lime mt-2 w-full py-3.5 text-sm cursor-pointer disabled:opacity-50"
          >
            {{ busy ? "Memproses..." : mode === "login" ? "Masuk ke Dashboard" : "Daftar & Masuk" }}
          </button>
        </form>
      </div>
    </div>
  </div>
</template>
