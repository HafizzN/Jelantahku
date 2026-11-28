<script setup lang="ts">
import { onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { CORE_DEMO_ROLES } from "../lib/core-roles";
import { useAuthStore } from "../stores/auth";
import { Lock, Mail, User, Building2, Sparkles, Database, ArrowRight } from "lucide-vue-next";

const auth = useAuthStore();
const router = useRouter();

const mode = ref<"login" | "register">("login");
const email = ref("");
const password = ref("");
const displayName = ref("");
const accountType = ref<"household" | "culinary" | "merchant" | "processor">("household");
const orgName = ref("");

const busy = ref(false);
const seeding = ref(false);
const error = ref("");
const info = ref("");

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
    router.push("/dashboard");
  } catch (err: any) {
    error.value = err?.message || "Autentikasi gagal";
  } finally {
    busy.value = false;
  }
}

async function handleSeed() {
  seeding.value = true;
  error.value = "";
  info.value = "";
  try {
    const res = await auth.seedDemo();
    info.value = res.message;
  } catch (err: any) {
    error.value = err?.message || "Gagal menyiapkan data demo";
  } finally {
    seeding.value = false;
  }
}

async function quickLogin(accEmail: string, accPassword: string) {
  busy.value = true;
  error.value = "";
  try {
    await auth.login(accEmail, accPassword);
    router.push("/dashboard");
  } catch {
    try {
      await auth.seedDemo();
      await auth.login(accEmail, accPassword);
      router.push("/dashboard");
    } catch (err: any) {
      error.value = err?.message || "Gagal login akun demo";
    }
  } finally {
    busy.value = false;
  }
}

onMounted(async () => {
  await auth.fetchDemoAccounts().catch(() => {});
});
</script>

<template>
  <div class="mx-auto max-w-[1280px] px-6 py-10 md:px-10">
    <div class="grid gap-8 lg:grid-cols-12">
      <!-- Auth Form -->
      <div class="animate-enter lg:col-span-5">
        <div class="wise-card rounded-[32px] p-6 sm:p-8">
          <div class="flex items-center gap-1.5 rounded-full bg-[#f4fcf0] p-1.5 mb-6 border border-[#def7cd]">
            <button
              @click="mode = 'login'"
              class="flex-1 rounded-full py-2 text-xs font-extrabold transition cursor-pointer"
              :class="mode === 'login' ? 'bg-[#123802] text-white' : 'text-slate-600 hover:text-[#123802]'"
            >
              Masuk (JWT)
            </button>
            <button
              @click="mode = 'register'"
              class="flex-1 rounded-full py-2 text-xs font-extrabold transition cursor-pointer"
              :class="mode === 'register' ? 'bg-[#123802] text-white' : 'text-slate-600 hover:text-[#123802]'"
            >
              Daftar Akun Baru
            </button>
          </div>

          <h1 class="text-2xl font-extrabold text-[#0e0f0c]">
            {{ mode === "login" ? "Masuk ke JelantahKu" : "Buat Akun JelantahKu" }}
          </h1>
          <p class="mt-1 text-xs text-slate-500">
            Autentikasi aman dengan HS256 JWT (`JWT_SECRET`) & sesi database.
          </p>

          <div v-if="error" class="mt-4 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-800">
            {{ error }}
          </div>
          <div v-if="info" class="mt-4 rounded-2xl border border-[#82eb34] bg-[#def7cd] p-3 text-xs font-bold text-[#123802]">
            {{ info }}
          </div>

          <form @submit.prevent="handleSubmit" class="mt-5 space-y-4">
            <div v-if="mode === 'register'">
              <label class="mb-1.5 block text-xs font-bold text-[#0e0f0c]">Nama Lengkap</label>
              <div class="relative">
                <User class="absolute top-3 left-3.5 h-4 w-4 text-slate-400" />
                <input
                  v-model="displayName"
                  required
                  placeholder="Contoh: Budi Santoso"
                  class="w-full rounded-2xl border border-slate-300 bg-white py-2.5 pr-4 pl-10 text-sm text-[#0e0f0c] outline-none focus:border-[#123802]"
                />
              </div>
            </div>

            <div>
              <label class="mb-1.5 block text-xs font-bold text-[#0e0f0c]">Email</label>
              <div class="relative">
                <Mail class="absolute top-3 left-3.5 h-4 w-4 text-slate-400" />
                <input
                  v-model="email"
                  type="email"
                  required
                  placeholder="nama@jelantahku.id"
                  class="w-full rounded-2xl border border-slate-300 bg-white py-2.5 pr-4 pl-10 text-sm text-[#0e0f0c] outline-none focus:border-[#123802]"
                />
              </div>
            </div>

            <div>
              <label class="mb-1.5 block text-xs font-bold text-[#0e0f0c]">Kata Sandi</label>
              <div class="relative">
                <Lock class="absolute top-3 left-3.5 h-4 w-4 text-slate-400" />
                <input
                  v-model="password"
                  type="password"
                  required
                  minlength="8"
                  placeholder="Minimal 8 karakter"
                  class="w-full rounded-2xl border border-slate-300 bg-white py-2.5 pr-4 pl-10 text-sm text-[#0e0f0c] outline-none focus:border-[#123802]"
                />
              </div>
            </div>

            <template v-if="mode === 'register'">
              <div>
                <label class="mb-1.5 block text-xs font-bold text-[#0e0f0c]">Jenis Akun</label>
                <select
                  v-model="accountType"
                  class="w-full rounded-2xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0e0f0c]"
                >
                  <option value="household">Penyetor Rumah Tangga</option>
                  <option value="culinary">UMKM Kuliner</option>
                  <option value="merchant">Merchant Mitra UMKM</option>
                  <option value="processor">Fasilitas Pengolah Biofuel</option>
                </select>
              </div>
              <div v-if="accountType !== 'household'">
                <label class="mb-1.5 block text-xs font-bold text-[#0e0f0c]">Nama Usaha / Organisasi</label>
                <div class="relative">
                  <Building2 class="absolute top-3 left-3.5 h-4 w-4 text-slate-400" />
                  <input
                    v-model="orgName"
                    required
                    placeholder="Contoh: RM Minang Sejahtera"
                    class="w-full rounded-2xl border border-slate-300 bg-white py-2.5 pr-4 pl-10 text-sm text-[#0e0f0c]"
                  />
                </div>
              </div>
            </template>

            <button
              type="submit"
              :disabled="busy"
              class="btn-lime w-full py-3 text-sm cursor-pointer disabled:opacity-50"
            >
              {{ busy ? "Memproses..." : mode === "login" ? "Masuk ke Dashboard" : "Buat Akun & Masuk" }}
            </button>
          </form>
        </div>
      </div>

      <!-- 9 Demo Role Accounts Grid -->
      <div class="animate-enter stagger-2 lg:col-span-7">
        <div class="wise-card rounded-[32px] p-6 sm:p-8">
          <div class="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <div class="inline-flex items-center gap-1.5 rounded-full bg-[#def7cd] px-3 py-1 text-xs font-extrabold text-[#123802]">
                <Sparkles class="h-3.5 w-3.5" />
                Akses Instan 5 Peran Utama
              </div>
              <h2 class="mt-2 text-xl font-extrabold text-[#0e0f0c]">Pilih Peran untuk Masuk 1 Klik</h2>
            </div>
            <button
              @click="handleSeed"
              :disabled="seeding"
              class="btn-forest flex items-center gap-1.5 px-4 py-2 text-xs cursor-pointer"
            >
              <Database class="h-3.5 w-3.5 text-[#82eb34]" />
              {{ seeding ? "Menyiapkan..." : "Seed Data Demo" }}
            </button>
          </div>

          <div class="grid gap-3 sm:grid-cols-2">
            <button
              v-for="acc in CORE_DEMO_ROLES"
              :key="acc.roleKey"
              @click="quickLogin(acc.email, acc.password)"
              :disabled="busy"
              class="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-[#f8fdf5] p-4 text-left transition-all hover:border-[#82eb34] hover:bg-[#def7cd]/55 hover:-translate-y-0.5 cursor-pointer"
            >
              <div>
                <div class="flex items-center justify-between gap-2">
                  <span class="text-xs font-extrabold text-[#207505]">{{ acc.roleLabel }}</span>
                  <ArrowRight class="h-3.5 w-3.5 text-slate-400 transition-transform group-hover:translate-x-1 group-hover:text-[#123802]" />
                </div>
                <div class="mt-1 text-sm font-extrabold text-[#0e0f0c]">{{ acc.displayName }}</div>
                <p class="mt-1 text-[11px] leading-relaxed text-slate-600 line-clamp-2">
                  {{ acc.description }}
                </p>
              </div>
              <div class="mt-3 font-mono text-[10px] text-slate-400">{{ acc.email }}</div>
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
