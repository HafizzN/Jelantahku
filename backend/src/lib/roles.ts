import type { DbClient } from "./db";
import { ActorProfile, DomainError, getActorProfile } from "./domain";

/** Lima peran produk JelantahKu, dipetakan dari keanggotaan organisasi. */
export type ProductRole = "admin" | "courier" | "umkm" | "facility" | "household";

export const PRODUCT_ROLE_LABELS: Record<ProductRole, string> = {
  admin: "Admin",
  courier: "Kurir",
  umkm: "UMKM",
  facility: "Fasilitas Biofuel",
  household: "Rumah Tangga",
};

function hasOperatorMembership(p: ActorProfile, roles: string[]): boolean {
  return p.memberships.some(
    (m) => m.org_kind === "operator" && m.org_active && roles.includes(m.role)
  );
}

/** Admin = anggota aktif operator dengan peran ops, finance, atau reviewer (data lama). */
export function isAdmin(p: ActorProfile): boolean {
  return hasOperatorMembership(p, ["ops", "finance", "reviewer"]);
}

export function isCourier(p: ActorProfile): boolean {
  return hasOperatorMembership(p, ["collector"]);
}

export function isUmkm(p: ActorProfile): boolean {
  return Boolean(p.culinary_donor_id) && p.culinary_role === "owner";
}

export function isFacility(p: ActorProfile): boolean {
  return p.memberships.some((m) => m.org_kind === "processor" && m.org_active);
}

/** Admin, kurir, dan fasilitas adalah akun staf: mereka mengelola, bukan menyetor. */
export function isStaff(p: ActorProfile): boolean {
  return isAdmin(p) || isCourier(p) || isFacility(p);
}

/** Hanya rumah tangga dan UMKM yang boleh setor, memegang dompet, dan menukar poin. */
export function isDonorRole(p: ActorProfile): boolean {
  return isUmkm(p) || !isStaff(p);
}

export function productRolesOf(p: ActorProfile): ProductRole[] {
  const roles: ProductRole[] = [];
  if (isAdmin(p)) roles.push("admin");
  if (isCourier(p)) roles.push("courier");
  if (isUmkm(p)) roles.push("umkm");
  if (isFacility(p)) roles.push("facility");
  if (roles.length === 0 || (p.personal_donor_id && !isStaff(p))) roles.push("household");
  return roles;
}

export async function requireFacilityOrAdmin(
  client: DbClient,
  actorId: string
): Promise<{ profile: ActorProfile; processorId: string | null; admin: boolean }> {
  const p = await getActorProfile(actorId, client);
  const admin = isAdmin(p);
  const mem = p.memberships.find((m) => m.org_kind === "processor" && m.org_active);
  if (!admin && !mem) throw new DomainError("FORBIDDEN", "Khusus Fasilitas Biofuel atau Admin");
  return { profile: p, processorId: mem?.org_id ?? null, admin };
}

export async function requireAdmin(client: DbClient, actorId: string): Promise<ActorProfile> {
  const p = await getActorProfile(actorId, client);
  if (!isAdmin(p)) throw new DomainError("FORBIDDEN", "Khusus Admin");
  return p;
}

export async function requireCourier(client: DbClient, actorId: string): Promise<ActorProfile> {
  const p = await getActorProfile(actorId, client);
  if (!isCourier(p)) throw new DomainError("FORBIDDEN", "Khusus Kurir");
  return p;
}
