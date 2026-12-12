import { describe, expect, it } from "vitest";
import type { ActorMembership, ActorProfile } from "./lib/domain";
import { isAdmin, isCourier, productRolesOf } from "./lib/roles";

function mem(
  kind: ActorMembership["org_kind"],
  role: ActorMembership["role"],
  active = true
): ActorMembership {
  return {
    org_id: `${kind}-org`,
    org_name: `${kind} org`,
    org_kind: kind,
    org_active: active,
    org_verified_at: null,
    role,
  };
}

function profile(
  memberships: ActorMembership[],
  extra: Partial<ActorProfile> = {}
): ActorProfile {
  return {
    id: "u1",
    auth_subject: "local:x",
    email: "x@y.id",
    display_name: "X",
    disabled: false,
    personal_donor_id: "d1",
    culinary_donor_id: null,
    culinary_role: null,
    memberships,
    ...extra,
  };
}

describe("productRolesOf — 5 peran produk", () => {
  it("first admin lama (ops+finance+reviewer+collector) tetap admin dan kurir", () => {
    const p = profile([
      mem("operator", "ops"),
      mem("operator", "finance"),
      mem("operator", "reviewer"),
      mem("operator", "collector"),
    ]);
    // akun staf tidak ikut menjadi penyetor rumah tangga
    expect(productRolesOf(p)).toEqual(["admin", "courier"]);
  });

  it("anggota keuangan saja dihitung admin", () => {
    expect(productRolesOf(profile([mem("operator", "finance")]))).toContain("admin");
  });

  it("akun merchant lama jatuh ke rumah tangga", () => {
    expect(productRolesOf(profile([mem("merchant", "owner")]))).toEqual(["household"]);
  });

  it("staf dapur lama jatuh ke rumah tangga", () => {
    const p = profile([mem("culinary", "staff")], {
      culinary_donor_id: "cd1",
      culinary_role: "staff",
    });
    expect(productRolesOf(p)).toEqual(["household"]);
  });

  it("pemilik kuliner menjadi umkm", () => {
    const p = profile([mem("culinary", "owner")], {
      culinary_donor_id: "cd1",
      culinary_role: "owner",
    });
    expect(productRolesOf(p)).toEqual(["umkm", "household"]);
  });

  it("anggota processor menjadi fasilitas", () => {
    expect(productRolesOf(profile([mem("processor", "ops")]))).toEqual(["facility"]);
  });

  it("organisasi operator nonaktif tidak memberi akses admin/kurir", () => {
    const p = profile([mem("operator", "ops", false), mem("operator", "collector", false)]);
    expect(isAdmin(p)).toBe(false);
    expect(isCourier(p)).toBe(false);
  });

  it("tanpa dompet pribadi dan tanpa peran tetap household", () => {
    expect(productRolesOf(profile([], { personal_donor_id: null }))).toEqual(["household"]);
  });
});
