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

export function productRolesOf(p: ActorProfile): ProductRole[] {
  const roles: ProductRole[] = [];
  if (isAdmin(p)) roles.push("admin");
  if (isCourier(p)) roles.push("courier");
  if (isUmkm(p)) roles.push("umkm");
  if (isFacility(p)) roles.push("facility");
  if (p.personal_donor_id || roles.length === 0) roles.push("household");
  return roles;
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
