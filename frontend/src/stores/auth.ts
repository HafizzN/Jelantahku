import { defineStore } from "pinia";
import { ref, computed } from "vue";
import { apiFetch, setStoredToken } from "../lib/api";

export interface ActorMembership {
  org_id: string;
  org_name: string;
  org_kind: "culinary" | "merchant" | "processor" | "operator";
  org_active: boolean;
  org_verified_at: string | null;
  role: "owner" | "staff" | "collector" | "ops" | "finance" | "reviewer";
}

export interface ActorProfile {
  id: string;
  auth_subject: string;
  email: string | null;
  display_name: string;
  disabled: boolean;
  personal_donor_id: string | null;
  culinary_donor_id: string | null;
  culinary_role: "owner" | "staff" | null;
  memberships: ActorMembership[];
}

/** Lima peran produk; logika sama dengan backend/src/lib/roles.ts. */
export type ProductRole = "admin" | "courier" | "umkm" | "facility" | "household";

export function productRolesOf(p: ActorProfile | null): ProductRole[] {
  if (!p) return [];
  const op = (roles: string[]) =>
    p.memberships.some((m) => m.org_kind === "operator" && m.org_active && roles.includes(m.role));
  const roles: ProductRole[] = [];
  if (op(["ops", "finance", "reviewer"])) roles.push("admin");
  if (op(["collector"])) roles.push("courier");
  if (p.culinary_donor_id && p.culinary_role === "owner") roles.push("umkm");
  if (p.memberships.some((m) => m.org_kind === "processor" && m.org_active)) roles.push("facility");
  // Admin, kurir, dan fasilitas adalah akun staf: tidak ikut menyetor.
  const staff = roles.some((r) => r === "admin" || r === "courier" || r === "facility");
  if (roles.length === 0 || (p.personal_donor_id && !staff)) roles.push("household");
  return roles;
}

export interface DemoAccount {
  roleLabel: string;
  roleKey: ProductRole;
  displayName: string;
  email: string;
  password: string;
  organization?: string;
  description: string;
}

export const useAuthStore = defineStore("auth", () => {
  const actor = ref<ActorProfile | null>(null);
  const loading = ref(false);
  const initialized = ref(false);
  const demoAccounts = ref<DemoAccount[]>([]);

  const isAuthenticated = computed(() => Boolean(actor.value));

  const roles = computed(() => productRolesOf(actor.value));
  const is = (role: ProductRole) => roles.value.includes(role);

  async function fetchMe() {
    loading.value = true;
    try {
      const res = await apiFetch<{ actor: ActorProfile | null }>("/auth/me");
      actor.value = res.actor;
    } catch {
      actor.value = null;
    } finally {
      loading.value = false;
      initialized.value = true;
    }
  }

  async function fetchDemoAccounts() {
    const res = await apiFetch<{ accounts: DemoAccount[] }>("/auth/demo-accounts");
    demoAccounts.value = res.accounts;
    return res.accounts;
  }

  async function seedDemo() {
    const res = await apiFetch<{ ok: boolean; message: string; accounts: DemoAccount[] }>("/seed", {
      method: "POST",
    });
    demoAccounts.value = res.accounts;
    return res;
  }

  async function login(email: string, password: string) {
    const res = await apiFetch<{ ok: boolean; token: string }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    if (res.token) setStoredToken(res.token);
    await fetchMe();
    return res;
  }

  async function register(payload: {
    displayName: string;
    email: string;
    password: string;
    accountType: "household" | "umkm" | "facility";
    orgName?: string;
  }) {
    const res = await apiFetch<{ ok: boolean; token: string }>("/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    if (res.token) setStoredToken(res.token);
    await fetchMe();
    return res;
  }

  async function logout() {
    try {
      await apiFetch("/auth/logout", { method: "POST" });
    } finally {
      setStoredToken(null);
      actor.value = null;
    }
  }

  return {
    actor,
    loading,
    initialized,
    demoAccounts,
    isAuthenticated,
    roles,
    is,
    fetchMe,
    fetchDemoAccounts,
    seedDemo,
    login,
    register,
    logout,
  };
});
