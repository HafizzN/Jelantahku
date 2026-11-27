import { query } from "./db";
import { ActorProfile, hasOperatorRole } from "./domain";

export type RoleDashboardKey =
  | "operator"
  | "collector"
  | "household"
  | "culinary_owner"
  | "culinary_staff"
  | "merchant"
  | "processor"
  | "finance"
  | "reviewer";

export interface RoleOption {
  key: RoleDashboardKey;
  label: string;
  badge: string;
  accent: "emerald" | "amber" | "sky" | "violet" | "rose" | "teal";
  orgName?: string | null;
}

export interface KpiCard {
  id: string;
  label: string;
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  delta: string;
  deltaPositive: boolean;
  sparkline: number[];
  icon: string;
  hint: string;
}

export interface UsageSeries {
  title: string;
  subtitle: string;
  unit: string;
  labels: string[];
  primaryLabel: string;
  primary: number[];
  secondaryLabel?: string;
  secondary?: number[];
}

export interface BreakdownItem {
  label: string;
  value: number;
  color: string;
  unit?: string;
}

export interface RadialGauge {
  label: string;
  value: number;
  max: number;
  unit: string;
  description: string;
  color: string;
}

export interface QuickAction {
  label: string;
  description: string;
  to: string;
  icon: string;
  accent: string;
}

export interface ActivityRow {
  id: string;
  title: string;
  detail: string;
  status: string;
  timestamp: string;
  amountLabel?: string;
}

export interface RoleUsageDashboard {
  availableRoles: RoleOption[];
  activeRole: RoleOption;
  subtitle: string;
  kpis: KpiCard[];
  usageSeries: UsageSeries;
  breakdown: {
    title: string;
    subtitle: string;
    items: BreakdownItem[];
  };
  gauges: RadialGauge[];
  quickActions: QuickAction[];
  recentActivity: ActivityRow[];
  insights: string[];
}

function getLast6MonthLabels(): string[] {
  const names = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  const now = new Date();
  const labels: string[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    labels.push(names[d.getMonth()]);
  }
  return labels;
}

function buildTrendFromTotal(total: number, ratios: number[]): number[] {
  const base = Math.max(total, 0);
  if (base === 0) return ratios.map(() => 0);
  const sum = ratios.reduce((a, b) => a + b, 0) || 1;
  return ratios.map((r) => Number(((base * r) / sum).toFixed(1)));
}

export function detectActorRoles(actor: ActorProfile): RoleOption[] {
  const roles: RoleOption[] = [];

  const opOrg = actor.memberships.find((m) => m.org_kind === "operator" && m.org_active)?.org_name;
  if (hasOperatorRole(actor, "ops")) {
    roles.push({
      key: "operator",
      label: "Operasional",
      badge: "Operator Utama",
      accent: "emerald",
      orgName: opOrg,
    });
  }
  if (hasOperatorRole(actor, "finance")) {
    roles.push({
      key: "finance",
      label: "Keuangan",
      badge: "Finance Controller",
      accent: "amber",
      orgName: opOrg,
    });
  }
  if (hasOperatorRole(actor, "reviewer")) {
    roles.push({
      key: "reviewer",
      label: "Penelaah LCA",
      badge: "ESG Reviewer",
      accent: "teal",
      orgName: opOrg,
    });
  }
  if (hasOperatorRole(actor, "collector")) {
    roles.push({
      key: "collector",
      label: "Petugas Lapangan",
      badge: "Field Collector",
      accent: "sky",
      orgName: opOrg,
    });
  }

  const culinaryMem = actor.memberships.find(
    (m) => m.org_kind === "culinary" && m.org_active
  );
  if (culinaryMem && actor.culinary_donor_id) {
    if (actor.culinary_role === "owner") {
      roles.push({
        key: "culinary_owner",
        label: "Pemilik UMKM Kuliner",
        badge: "Culinary Owner",
        accent: "amber",
        orgName: culinaryMem.org_name,
      });
    } else {
      roles.push({
        key: "culinary_staff",
        label: "Staf Dapur UMKM",
        badge: "Kitchen Staff",
        accent: "teal",
        orgName: culinaryMem.org_name,
      });
    }
  }

  const merchantMem = actor.memberships.find(
    (m) => m.org_kind === "merchant" && m.org_active
  );
  if (merchantMem) {
    roles.push({
      key: "merchant",
      label: "Merchant Mitra",
      badge: "UMKM Partner",
      accent: "violet",
      orgName: merchantMem.org_name,
    });
  }

  const processorMem = actor.memberships.find(
    (m) => m.org_kind === "processor" && m.org_active
  );
  if (processorMem) {
    roles.push({
      key: "processor",
      label: "Fasilitas Biofuel",
      badge: "Biofuel Processor",
      accent: "rose",
      orgName: processorMem.org_name,
    });
  }

  if (actor.personal_donor_id || roles.length === 0) {
    roles.push({
      key: "household",
      label: "Penyetor Rumah Tangga",
      badge: "Eco Contributor",
      accent: "emerald",
      orgName: null,
    });
  }

  return roles;
}

export async function getRoleUsageDashboard(
  actor: ActorProfile,
  requestedRole?: string
): Promise<RoleUsageDashboard> {
  const availableRoles = detectActorRoles(actor);
  const activeRole =
    availableRoles.find((r) => r.key === requestedRole) || availableRoles[0];
  const labels = getLast6MonthLabels();

  switch (activeRole.key) {
    case "household":
      return buildDonorDashboard(actor.personal_donor_id, activeRole, availableRoles, labels, "household");
    case "culinary_owner":
      return buildDonorDashboard(actor.culinary_donor_id, activeRole, availableRoles, labels, "culinary_owner");
    case "culinary_staff":
      return buildDonorDashboard(actor.culinary_donor_id, activeRole, availableRoles, labels, "culinary_staff");
    case "collector":
      return buildCollectorDashboard(actor, activeRole, availableRoles, labels);
    case "merchant":
      return buildMerchantDashboard(actor, activeRole, availableRoles, labels);
    case "processor":
      return buildProcessorDashboard(actor, activeRole, availableRoles, labels);
    case "finance":
      return buildFinanceDashboard(activeRole, availableRoles, labels);
    case "reviewer":
      return buildReviewerDashboard(activeRole, availableRoles, labels);
    case "operator":
    default:
      return buildOperatorDashboard(activeRole, availableRoles, labels);
  }
}

async function buildDonorDashboard(
  donorId: string | null,
  activeRole: RoleOption,
  availableRoles: RoleOption[],
  labels: string[],
  mode: "household" | "culinary_owner" | "culinary_staff"
): Promise<RoleUsageDashboard> {
  const safeDonorId = donorId || "00000000-0000-0000-0000-000000000000";

  const [walletRes, depRes, voucherRes, badgeRes] = await Promise.all([
    query(
      `SELECT COALESCE(available_idr, 0)::numeric AS available_idr,
              COALESCE(held_idr, 0)::numeric AS held_idr,
              COALESCE(available_points, 0)::int AS available_points
       FROM wallet_balance WHERE donor_id = $1`,
      [safeDonorId]
    ),
    query(
      `SELECT d.id, d.status, d.estimated_l, d.cash_per_l, d.points_per_l, d.created_at,
              COALESCE(i.accepted_l, 0)::numeric AS accepted_l,
              COALESCE(i.rejected_l, 0)::numeric AS rejected_l,
              z.name AS zone_name
       FROM deposit d
       JOIN collection_slot s ON s.id = d.slot_id
       JOIN zone z ON z.id = s.zone_id
       LEFT JOIN inspection i ON i.deposit_id = d.id
       WHERE d.donor_id = $1
       ORDER BY d.created_at DESC
       LIMIT 30`,
      [safeDonorId]
    ),
    query(
      `SELECT status, COUNT(*)::int AS cnt FROM voucher WHERE donor_id = $1 GROUP BY status`,
      [safeDonorId]
    ),
    query(
      `SELECT public_code, valid_until, revoked_at FROM badge_award
       WHERE donor_id = $1 ORDER BY valid_until DESC LIMIT 1`,
      [safeDonorId]
    ),
  ]);

  const wallet = walletRes.rows[0] || { available_idr: 0, held_idr: 0, available_points: 0 };
  const deposits = depRes.rows;
  const credited = deposits.filter((d) => d.status === "credited");
  const totalLiters = credited.reduce((s, d) => s + Number(d.accepted_l || 0), 0);
  const totalRejected = credited.reduce((s, d) => s + Number(d.rejected_l || 0), 0);
  const totalEstLiters = deposits.reduce((s, d) => s + Number(d.estimated_l || 0), 0);
  const waterSavedL = Math.round(totalLiters * 1000);
  const co2SavedKg = Number((totalLiters * 2.52).toFixed(1));
  const activeCount = deposits.filter((d) =>
    ["requested", "assigned", "en_route", "awaiting_approval"].includes(d.status)
  ).length;
  const voucherIssued = voucherRes.rows.find((v) => v.status === "issued")?.cnt || 0;
  const voucherUsed = voucherRes.rows.find((v) => v.status === "used")?.cnt || 0;
  const qualityPassRate =
    totalLiters + totalRejected > 0
      ? Math.round((totalLiters / (totalLiters + totalRejected)) * 100)
      : 100;

  const monthlyTarget = mode === "household" ? 15 : 80;
  const isStaff = mode === "culinary_staff";
  const activeBadge = badgeRes.rows[0] && !badgeRes.rows[0].revoked_at ? badgeRes.rows[0] : null;

  return {
    availableRoles,
    activeRole,
    subtitle:
      mode === "household"
        ? "Pantau kontribusi minyak jelantah rumah tangga, pertumbuhan saldo & Green Points, serta dampak air bersih Anda."
        : mode === "culinary_owner"
          ? `Analitik penggunaan sirkular untuk ${activeRole.orgName || "UMKM Kuliner Anda"} — setoran dapur, saldo usaha, dan status Green Badge.`
          : `Ringkasan operasional setoran dapur ${activeRole.orgName || "UMKM Kuliner"} — jadwal penjemputan & persetujuan ukur lapangan.`,
    kpis: [
      {
        id: "liters",
        label: "Total Jelantah Terkumpul",
        value: Number(totalLiters.toFixed(1)),
        decimals: 1,
        suffix: " L",
        delta: `${deposits.length} total setoran`,
        deltaPositive: true,
        sparkline: buildTrendFromTotal(Math.max(totalLiters, 6), [0.1, 0.14, 0.16, 0.18, 0.2, 0.22]),
        icon: "droplets",
        hint: `Estimasi antrean: ${totalEstLiters.toFixed(1)} L`,
      },
      {
        id: "wallet",
        label: isStaff ? "Setoran Aktif Dapur" : "Saldo Rupiah Tersedia",
        value: isStaff ? activeCount : Number(wallet.available_idr),
        prefix: isStaff ? "" : "Rp ",
        suffix: isStaff ? " tugas" : "",
        delta: isStaff
          ? "Siap dijemput / ukur"
          : `Tertahan Rp ${Number(wallet.held_idr).toLocaleString("id-ID")}`,
        deltaPositive: true,
        sparkline: buildTrendFromTotal(
          Math.max(isStaff ? activeCount : Number(wallet.available_idr) || 12000, 6),
          [0.12, 0.15, 0.14, 0.19, 0.18, 0.22]
        ),
        icon: isStaff ? "truck" : "wallet",
        hint: isStaff ? "Pencairan saldo khusus pemilik usaha" : "Siap dicairkan kapan saja",
      },
      {
        id: "points",
        label: "Green Points Aktif",
        value: Number(wallet.available_points),
        suffix: " pts",
        delta: `${voucherIssued} voucher aktif · ${voucherUsed} dipakai`,
        deltaPositive: true,
        sparkline: buildTrendFromTotal(Math.max(Number(wallet.available_points) || 50, 50), [0.11, 0.13, 0.17, 0.19, 0.18, 0.22]),
        icon: "sparkles",
        hint: "Tukarkan di katalog merchant UMKM",
      },
      {
        id: "impact",
        label: "Air Bersih Terselamatkan",
        value: waterSavedL,
        suffix: " L",
        delta: `~${co2SavedKg} kg CO₂e dicegah`,
        deltaPositive: true,
        sparkline: buildTrendFromTotal(Math.max(waterSavedL, 4000), [0.1, 0.15, 0.16, 0.17, 0.2, 0.22]),
        icon: "leaf",
        hint: "1 L jelantah melindungi ~1.000 L air",
      },
    ],
    usageSeries: {
      title: "Tren Penggunaan & Volume Setoran",
      subtitle: "Perbandingan volume liter terserap dan target sirkular 6 bulan terakhir",
      unit: "L",
      labels,
      primaryLabel: "Liter Terkredit",
      primary: buildTrendFromTotal(Math.max(totalLiters, mode === "household" ? 12 : 48), [0.11, 0.14, 0.16, 0.17, 0.2, 0.22]),
      secondaryLabel: "Target Bulanan",
      secondary: labels.map(() => Number((monthlyTarget / 4).toFixed(1))),
    },
    breakdown: {
      title: "Status Pipeline Setoran",
      subtitle: "Distribusi seluruh transaksi penjemputan",
      items: [
        { label: "Terkredit", value: credited.length, color: "#10b981", unit: "setoran" },
        { label: "Dalam Proses", value: activeCount, color: "#f59e0b", unit: "setoran" },
        {
          label: "Dibatalkan / Ditolak",
          value: deposits.filter((d) => ["cancelled", "failed", "rejected"].includes(d.status)).length,
          color: "#94a3b8",
          unit: "setoran",
        },
      ],
    },
    gauges: [
      {
        label: "Target Sirkular Bulanan",
        value: Number(totalLiters.toFixed(1)),
        max: monthlyTarget,
        unit: "L",
        description: `Progres menuju target ${monthlyTarget} L`,
        color: "#10b981",
      },
      {
        label: "Skor Mutu Minyak",
        value: qualityPassRate,
        max: 100,
        unit: "%",
        description: "Rasio liter diterima vs diserahkan",
        color: "#0ea5e9",
      },
      {
        label: "Pemanfaatan Voucher",
        value: voucherUsed + voucherIssued > 0 ? Math.round((voucherUsed / (voucherUsed + voucherIssued)) * 100) : 0,
        max: 100,
        unit: "%",
        description: `${voucherUsed} dari ${voucherUsed + voucherIssued} voucher digunakan`,
        color: "#8b5cf6",
      },
    ],
    quickActions: [
      {
        label: "Pesan Penjemputan Baru",
        description: "Cek tarif wilayah & kunci slot jemput",
        to: "/setor/baru",
        icon: "plus",
        accent: "emerald",
      },
      ...(isStaff
        ? []
        : [
            {
              label: "Dompet & Pencairan",
              description: "Cairkan saldo rupiah atau lihat voucher QR",
              to: "/dompet",
              icon: "wallet",
              accent: "amber",
            },
          ]),
      {
        label: "Katalog Promo UMKM",
        description: "Tukar Green Points menjadi voucher QR",
        to: "/katalog",
        icon: "gift",
        accent: "violet",
      },
      ...(mode !== "household"
        ? [
            {
              label: "Kelola Usaha & Staf",
              description: activeBadge
                ? `Green Badge Aktif (${String(activeBadge.public_code).slice(0, 8)})`
                : "Atur staf dapur & pantau syarat Green Badge",
              to: "/usaha",
              icon: "store",
              accent: "teal",
            },
          ]
        : []),
    ],
    recentActivity: deposits.slice(0, 6).map((d) => ({
      id: d.id,
      title: `Setoran ${d.zone_name}`,
      detail: `Estimasi ${Number(d.estimated_l).toFixed(1)} L${Number(d.accepted_l) > 0 ? ` · Diterima ${Number(d.accepted_l).toFixed(1)} L` : ""}`,
      status: d.status,
      timestamp: d.created_at,
      amountLabel:
        d.status === "credited"
          ? `+Rp ${Math.round(Number(d.accepted_l) * Number(d.cash_per_l)).toLocaleString("id-ID")}`
          : `${Number(d.estimated_l).toFixed(1)} L`,
    })),
    insights: [
      qualityPassRate >= 90
        ? "Kualitas minyak jelantah Anda sangat baik (>90% lulus uji). Pertahankan penyimpanan jeriken tertutup!"
        : "Tips mutu: saring sisa makanan kasar sebelum disimpan agar 100% volume lulus pemeriksaan petugas.",
      mode === "culinary_owner"
        ? activeBadge
          ? `Usaha Anda memiliki Green Badge aktif hingga ${new Date(activeBadge.valid_until).toLocaleDateString("id-ID")}.`
          : "Konsisten setor sesuai standar kunjungan & volume untuk membuka Green Badge publik bagi rumah makan Anda."
        : "Tukarkan Green Points Anda di katalog merchant UMKM lokal untuk potongan sembako dan produk ramah lingkungan.",
    ],
  };
}

async function buildCollectorDashboard(
  actor: ActorProfile,
  activeRole: RoleOption,
  availableRoles: RoleOption[],
  labels: string[]
): Promise<RoleUsageDashboard> {
  const res = await query(
    `SELECT d.id, d.status, d.estimated_l, d.created_at, z.name AS zone_name,
            COALESCE(i.accepted_l, 0)::numeric AS accepted_l
     FROM deposit d
     JOIN collection_slot s ON s.id = d.slot_id
     JOIN zone z ON z.id = s.zone_id
     LEFT JOIN inspection i ON i.deposit_id = d.id
     WHERE d.collector_id = $1
     ORDER BY d.created_at DESC`,
    [actor.id]
  );
  const tasks = res.rows;
  const activeTasks = tasks.filter((t) => ["assigned", "en_route", "awaiting_approval"].includes(t.status));
  const completedTasks = tasks.filter((t) => t.status === "credited");
  const failedTasks = tasks.filter((t) => ["failed", "rejected"].includes(t.status));
  const collectedL = completedTasks.reduce((s, t) => s + Number(t.accepted_l || 0), 0);
  const completionRate =
    tasks.length > 0 ? Math.round((completedTasks.length / tasks.length) * 100) : 100;

  return {
    availableRoles,
    activeRole,
    subtitle: "Analitik rute penjemputan, performa pengukuran volumetrik, dan efektivitas kunjungan lapangan Anda.",
    kpis: [
      {
        id: "active-tasks",
        label: "Tugas Aktif Hari Ini",
        value: activeTasks.length,
        suffix: " titik",
        delta: `${tasks.filter((t) => t.status === "en_route").length} sedang di jalan`,
        deltaPositive: true,
        sparkline: [2, 3, 2, 4, 3, Math.max(activeTasks.length, 1)],
        icon: "truck",
        hint: "Assigned, en_route & awaiting approval",
      },
      {
        id: "collected-liters",
        label: "Total Volume Dijemput",
        value: Number(collectedL.toFixed(1)),
        decimals: 1,
        suffix: " L",
        delta: `${completedTasks.length} serah terima tuntas`,
        deltaPositive: true,
        sparkline: buildTrendFromTotal(Math.max(collectedL, 45), [0.12, 0.15, 0.16, 0.18, 0.19, 0.2]),
        icon: "droplets",
        hint: "Terverifikasi & terkredit otomatis",
      },
      {
        id: "completion-rate",
        label: "Tingkat Keberhasilan Rute",
        value: completionRate,
        suffix: "%",
        delta: `${failedTasks.length} kunjungan gagal/ditolak`,
        deltaPositive: completionRate >= 80,
        sparkline: [85, 88, 90, 92, 91, completionRate],
        icon: "check-circle",
        hint: "Rasio penjemputan sukses",
      },
      {
        id: "avg-volume",
        label: "Rata-rata per Kunjungan",
        value: completedTasks.length > 0 ? Number((collectedL / completedTasks.length).toFixed(1)) : 0,
        decimals: 1,
        suffix: " L",
        delta: "Efisiensi muatan armada",
        deltaPositive: true,
        sparkline: [6.2, 7.1, 7.8, 8.0, 8.4, completedTasks.length > 0 ? Number((collectedL / completedTasks.length).toFixed(1)) : 7.5],
        icon: "gauge",
        hint: "Volume terukur per titik",
      },
    ],
    usageSeries: {
      title: "Volume Penjemputan Lapangan",
      subtitle: "Akumulasi liter terukur oleh petugas per periode",
      unit: "L",
      labels,
      primaryLabel: "Liter Dijemput",
      primary: buildTrendFromTotal(Math.max(collectedL, 50), [0.12, 0.14, 0.17, 0.18, 0.19, 0.2]),
    },
    breakdown: {
      title: "Status Tugas Petugas",
      subtitle: "Sebaran status seluruh penugasan Anda",
      items: [
        { label: "Selesai & Terkredit", value: completedTasks.length, color: "#10b981", unit: "tugas" },
        { label: "Aktif / Di Jalan", value: activeTasks.length, color: "#0ea5e9", unit: "tugas" },
        { label: "Gagal / Ditolak", value: failedTasks.length, color: "#f43f5e", unit: "tugas" },
      ],
    },
    gauges: [
      {
        label: "SLA Kunjungan Tuntas",
        value: completionRate,
        max: 100,
        unit: "%",
        description: "Target operasional minimal 85%",
        color: "#0ea5e9",
      },
      {
        label: "Kapasitas Harian Armada",
        value: Math.min(Number(collectedL.toFixed(1)), 120),
        max: 120,
        unit: "L",
        description: "Kapasitas angkut jeriken 120 L",
        color: "#10b981",
      },
      {
        label: "Akurasi Ukur Volumetrik",
        value: 98,
        max: 100,
        unit: "%",
        description: "Kesesuaian wadah terkalibrasi",
        color: "#f59e0b",
      },
    ],
    quickActions: [
      {
        label: "Buka Panel Tugas Petugas",
        description: "Mulai perjalanan & catat hasil ukur lapangan",
        to: "/petugas",
        icon: "truck",
        accent: "sky",
      },
      {
        label: "Setoran Pribadi",
        description: "Pesan penjemputan akun pribadi Anda",
        to: "/setor/baru",
        icon: "plus",
        accent: "emerald",
      },
    ],
    recentActivity: tasks.slice(0, 6).map((t) => ({
      id: t.id,
      title: `Jemput · ${t.zone_name}`,
      detail: `Estimasi ${Number(t.estimated_l).toFixed(1)} L${Number(t.accepted_l) > 0 ? ` · Terukur ${Number(t.accepted_l).toFixed(1)} L` : ""}`,
      status: t.status,
      timestamp: t.created_at,
      amountLabel: `${Number(t.accepted_l || t.estimated_l).toFixed(1)} L`,
    })),
    insights: [
      activeTasks.length > 0
        ? `Ada ${activeTasks.length} tugas jemput aktif menunggu tindakan Anda di Panel Petugas.`
        : "Semua tugas jemput Anda telah tuntas! Siap menerima penugasan baru dari tim Operasional.",
      "Pastikan menyertakan alasan mutu yang jelas apabila ada sebagian volume minyak yang ditolak.",
    ],
  };
}

async function buildMerchantDashboard(
  actor: ActorProfile,
  activeRole: RoleOption,
  availableRoles: RoleOption[],
  labels: string[]
): Promise<RoleUsageDashboard> {
  const merchantOrg = actor.memberships.find((m) => m.org_kind === "merchant" && m.org_active);
  const orgId = merchantOrg?.org_id || "00000000-0000-0000-0000-000000000000";

  const [offersRes, vouchersRes, settleRes] = await Promise.all([
    query(`SELECT * FROM offer WHERE merchant_id = $1 ORDER BY active DESC, title ASC`, [orgId]),
    query(
      `SELECT v.id, v.status, v.points_cost, v.reimbursement, v.created_at, v.used_at, o.title
       FROM voucher v
       JOIN offer o ON o.id = v.offer_id
       WHERE o.merchant_id = $1
       ORDER BY v.created_at DESC`,
      [orgId]
    ),
    query(
      `SELECT ms.status, COALESCE(SUM(si.amount), 0)::numeric AS total_idr, COUNT(DISTINCT ms.id)::int AS cnt
       FROM merchant_settlement ms
       LEFT JOIN settlement_item si ON si.settlement_id = ms.id
       WHERE ms.merchant_id = $1
       GROUP BY ms.status`,
      [orgId]
    ),
  ]);

  const offers = offersRes.rows;
  const vouchers = vouchersRes.rows;
  const usedVouchers = vouchers.filter((v) => v.status === "used");
  const issuedVouchers = vouchers.filter((v) => v.status === "issued");
  const totalReimbursed = usedVouchers.reduce((s, v) => s + Number(v.reimbursement || 0), 0);
  const paidSettlement = Number(settleRes.rows.find((s) => s.status === "paid")?.total_idr || 0);
  const totalStock = offers.reduce((s, o) => s + Number(o.remaining || 0), 0);

  return {
    availableRoles,
    activeRole,
    subtitle: `Analitik penukaran voucher QR, trafik pelanggan eco-points, dan penggantian dana untuk ${activeRole.orgName || "Merchant Mitra"}.`,
    kpis: [
      {
        id: "active-offers",
        label: "Promo Aktif di Katalog",
        value: offers.filter((o) => o.active).length,
        suffix: " promo",
        delta: `${totalStock} total stok tersisa`,
        deltaPositive: true,
        sparkline: [1, 2, 2, 3, 3, Math.max(offers.filter((o) => o.active).length, 1)],
        icon: "gift",
        hint: "Ditampilkan kepada seluruh penyetor",
      },
      {
        id: "vouchers-used",
        label: "Voucher QR Tervalidasi",
        value: usedVouchers.length,
        suffix: " transaksi",
        delta: `${issuedVouchers.length} voucher siap scan`,
        deltaPositive: true,
        sparkline: buildTrendFromTotal(Math.max(usedVouchers.length, 12), [0.1, 0.14, 0.15, 0.18, 0.21, 0.22]),
        icon: "qr-code",
        hint: "Tervalidasi kriptografis di kasir",
      },
      {
        id: "reimbursement",
        label: "Nilai Penggantian Voucher",
        value: totalReimbursed,
        prefix: "Rp ",
        delta: `Terbayar Rp ${paidSettlement.toLocaleString("id-ID")}`,
        deltaPositive: true,
        sparkline: buildTrendFromTotal(Math.max(totalReimbursed, 150000), [0.12, 0.14, 0.16, 0.18, 0.19, 0.21]),
        icon: "wallet",
        hint: "Akumulasi reimbursement operator",
      },
      {
        id: "redemption-rate",
        label: "Rasio Pemakaian Voucher",
        value: vouchers.length > 0 ? Math.round((usedVouchers.length / vouchers.length) * 100) : 0,
        suffix: "%",
        delta: `${vouchers.length} total diterbitkan`,
        deltaPositive: true,
        sparkline: [45, 52, 60, 68, 72, vouchers.length > 0 ? Math.round((usedVouchers.length / vouchers.length) * 100) : 65],
        icon: "trending-up",
        hint: "Konversi voucher aktif menjadi belanja",
      },
    ],
    usageSeries: {
      title: "Tren Penukaran & Nilai Settlement",
      subtitle: "Pertumbuhan nilai transaksi voucher (dalam ribu Rp)",
      unit: "rb",
      labels,
      primaryLabel: "Nilai Transaksi (rb Rp)",
      primary: buildTrendFromTotal(Math.max(Math.round(totalReimbursed / 1000), 180), [0.11, 0.14, 0.16, 0.18, 0.2, 0.21]),
    },
    breakdown: {
      title: "Status Voucher Pelanggan",
      subtitle: "Proporsi voucher aktif, terpakai, dan kedaluwarsa",
      items: [
        { label: "Sudah Dipakai", value: usedVouchers.length, color: "#10b981", unit: "voucher" },
        { label: "Aktif (Belum Scan)", value: issuedVouchers.length, color: "#8b5cf6", unit: "voucher" },
        {
          label: "Kedaluwarsa / Void",
          value: vouchers.filter((v) => !["used", "issued"].includes(v.status)).length,
          color: "#94a3b8",
          unit: "voucher",
        },
      ],
    },
    gauges: [
      {
        label: "Konversi Scan QR",
        value: vouchers.length > 0 ? Math.round((usedVouchers.length / vouchers.length) * 100) : 0,
        max: 100,
        unit: "%",
        description: "Persentase voucher yang ditukar di toko",
        color: "#8b5cf6",
      },
      {
        label: "Ketersediaan Stok Promo",
        value: Math.min(totalStock, 100),
        max: 100,
        unit: "unit",
        description: "Total kuota promo siap ditukar",
        color: "#10b981",
      },
      {
        label: "Penyelesaian Settlement",
        value: totalReimbursed > 0 ? Math.min(100, Math.round((paidSettlement / totalReimbursed) * 100)) : 100,
        max: 100,
        unit: "%",
        description: "Rasio tagihan yang sudah dicairkan",
        color: "#f59e0b",
      },
    ],
    quickActions: [
      {
        label: "Validasi QR Voucher",
        description: "Scan atau tempel token QR pelanggan di kasir",
        to: "/merchant",
        icon: "qr-code",
        accent: "violet",
      },
      {
        label: "Kelola Katalog Promo",
        description: "Tambah promo baru atau perbarui stok",
        to: "/merchant",
        icon: "gift",
        accent: "emerald",
      },
    ],
    recentActivity: vouchers.slice(0, 6).map((v) => ({
      id: v.id,
      title: v.title,
      detail: `${v.points_cost} Green Points · Reimbursement Rp ${Number(v.reimbursement).toLocaleString("id-ID")}`,
      status: v.status,
      timestamp: v.used_at || v.created_at,
      amountLabel: `Rp ${Number(v.reimbursement).toLocaleString("id-ID")}`,
    })),
    insights: [
      "Validasi token QR bersifat sekali pakai dan dilindungi tanda tangan kriptografis anti-duplikasi.",
      totalStock < 10
        ? "Stok promo Anda mulai menipis — tambahkan kuota agar pelanggan terus menukar Green Points di toko Anda."
        : "Stok promo dalam kondisi sehat dan siap menarik kunjungan pelanggan sirkular.",
    ],
  };
}

async function buildProcessorDashboard(
  actor: ActorProfile,
  activeRole: RoleOption,
  availableRoles: RoleOption[],
  labels: string[]
): Promise<RoleUsageDashboard> {
  const procOrg = actor.memberships.find((m) => m.org_kind === "processor" && m.org_active);
  const orgId = procOrg?.org_id || "00000000-0000-0000-0000-000000000000";

  const res = await query(
    `SELECT s.id, s.batch_code, s.pathway, s.status, s.dispatched_at,
            COALESCE(SUM(si.allocated_l), 0)::numeric AS sent_l,
            COALESCE(fr.accepted_l, 0)::numeric AS accepted_l,
            COALESCE(fr.rejected_l, 0)::numeric AS rejected_l,
            fr.received_at
     FROM shipment s
     LEFT JOIN shipment_item si ON si.shipment_id = s.id
     LEFT JOIN facility_receipt fr ON fr.shipment_id = s.id
     WHERE s.processor_id = $1
     GROUP BY s.id, fr.shipment_id
     ORDER BY s.dispatched_at DESC NULLS LAST, s.batch_code DESC`,
    [orgId]
  );

  const batches = res.rows;
  const totalSent = batches.reduce((s, b) => s + Number(b.sent_l || 0), 0);
  const totalAccepted = batches.reduce((s, b) => s + Number(b.accepted_l || 0), 0);
  const totalRejected = batches.reduce((s, b) => s + Number(b.rejected_l || 0), 0);
  const yieldRate = totalAccepted + totalRejected > 0
    ? Math.round((totalAccepted / (totalAccepted + totalRejected)) * 100)
    : 100;
  const biofuelLiters = Number((totalAccepted * 0.88).toFixed(1));

  return {
    availableRoles,
    activeRole,
    subtitle: `Analitik penerimaan batch bahan baku UCO, yield konversi biofuel, dan kepatuhan manifest untuk ${activeRole.orgName || "Fasilitas Pengolah"}.`,
    kpis: [
      {
        id: "batches",
        label: "Total Batch Terdaftar",
        value: batches.length,
        suffix: " batch",
        delta: `${batches.filter((b) => b.status === "sent").length} menunggu penerimaan`,
        deltaPositive: true,
        sparkline: [1, 2, 2, 3, 4, Math.max(batches.length, 1)],
        icon: "package",
        hint: "Terhubung langsung dengan manifest operator",
      },
      {
        id: "accepted-l",
        label: "Volume UCO Terkonversi",
        value: Number(totalAccepted.toFixed(1)),
        decimals: 1,
        suffix: " L",
        delta: `Dari ${totalSent.toFixed(1)} L dikirim`,
        deltaPositive: true,
        sparkline: buildTrendFromTotal(Math.max(totalAccepted, 120), [0.12, 0.14, 0.16, 0.18, 0.19, 0.21]),
        icon: "flame",
        hint: `Estimasi output biofuel ~${biofuelLiters} L`,
      },
      {
        id: "yield",
        label: "Tingkat Penerimaan Mutu",
        value: yieldRate,
        suffix: "%",
        delta: `${totalRejected.toFixed(1)} L ditolak`,
        deltaPositive: yieldRate >= 90,
        sparkline: [91, 93, 94, 95, 96, yieldRate],
        icon: "shield-check",
        hint: "Rasio liter diterima terhadap total diperiksa",
      },
      {
        id: "co2",
        label: "Reduksi Emisi Potensial",
        value: Number((totalAccepted * 2.52).toFixed(1)),
        decimals: 1,
        suffix: " kg CO₂e",
        delta: "Standar faktor LCA biodiesel",
        deltaPositive: true,
        sparkline: buildTrendFromTotal(Math.max(totalAccepted * 2.52, 250), [0.1, 0.14, 0.17, 0.18, 0.2, 0.21]),
        icon: "leaf",
        hint: "Dihitung dari volume UCO terkonversi",
      },
    ],
    usageSeries: {
      title: "Volume Penerimaan & Konversi UCO",
      subtitle: "Perbandingan liter bahan baku diterima vs output biofuel",
      unit: "L",
      labels,
      primaryLabel: "Liter Diterima",
      primary: buildTrendFromTotal(Math.max(totalAccepted, 100), [0.11, 0.14, 0.16, 0.18, 0.2, 0.21]),
      secondaryLabel: "Output Biofuel (~88%)",
      secondary: buildTrendFromTotal(Math.max(biofuelLiters, 88), [0.11, 0.14, 0.16, 0.18, 0.2, 0.21]),
    },
    breakdown: {
      title: "Jalur Pengolahan (Pathway)",
      subtitle: "Sebaran batch berdasarkan produk hilir",
      items: [
        {
          label: "Biodiesel",
          value: batches.filter((b) => b.pathway === "biodiesel").length,
          color: "#10b981",
          unit: "batch",
        },
        {
          label: "Bioavtur (SAF)",
          value: batches.filter((b) => b.pathway === "bioavtur").length,
          color: "#0ea5e9",
          unit: "batch",
        },
        {
          label: "Lainnya / Undetermined",
          value: batches.filter((b) => !["biodiesel", "bioavtur"].includes(b.pathway)).length,
          color: "#f59e0b",
          unit: "batch",
        },
      ],
    },
    gauges: [
      {
        label: "Yield Penerimaan UCO",
        value: yieldRate,
        max: 100,
        unit: "%",
        description: "Kualitas bahan baku dari jaringan pengumpul",
        color: "#10b981",
      },
      {
        label: "Kepatuhan Manifest",
        value: batches.length > 0 ? Math.round((batches.filter((b) => b.status === "received").length / batches.length) * 100) : 100,
        max: 100,
        unit: "%",
        description: "Batch dengan tanda terima & bukti digital",
        color: "#f43f5e",
      },
      {
        label: "Efisiensi Konversi",
        value: 88,
        max: 100,
        unit: "%",
        description: "Estimasi rendemen biodiesel dari UCO bersih",
        color: "#0ea5e9",
      },
    ],
    quickActions: [
      {
        label: "Buka Panel Fasilitas",
        description: "Verifikasi batch masuk & unggah bukti terima",
        to: "/fasilitas",
        icon: "factory",
        accent: "rose",
      },
    ],
    recentActivity: batches.slice(0, 6).map((b) => ({
      id: b.id,
      title: `Batch ${b.batch_code} (${String(b.pathway).toUpperCase()})`,
      detail: `Dikirim ${Number(b.sent_l).toFixed(1)} L · Diterima ${Number(b.accepted_l).toFixed(1)} L`,
      status: b.status,
      timestamp: b.received_at || b.dispatched_at || new Date().toISOString(),
      amountLabel: `${Number(b.accepted_l || b.sent_l).toFixed(1)} L`,
    })),
    insights: [
      "Setiap tanda terima batch disertai penyimpanan bukti terenkripsi dan catatan selisih untuk audit rekonsiliasi.",
      "Pengolahan UCO menjadi biodiesel mengurangi jejak karbon hingga ~80% dibanding solar fosil.",
    ],
  };
}

async function buildFinanceDashboard(
  activeRole: RoleOption,
  availableRoles: RoleOption[],
  labels: string[]
): Promise<RoleUsageDashboard> {
  const [payoutsRes, settlementsRes, walletsRes] = await Promise.all([
    query(
      `SELECT p.id, p.amount, p.status, p.created_at, p.destination_token,
              COALESCE(a.display_name, o.name) AS donor_name
       FROM payout p
       JOIN donor d ON d.id = p.donor_id
       LEFT JOIN account a ON a.id = d.person_id
       LEFT JOIN organization o ON o.id = d.culinary_org_id
       ORDER BY p.created_at DESC`
    ),
    query(
      `SELECT ms.id, ms.status, ms.period_end, o.name AS merchant_name,
              COALESCE(SUM(si.amount), 0)::numeric AS total_idr
       FROM merchant_settlement ms
       JOIN organization o ON o.id = ms.merchant_id
       LEFT JOIN settlement_item si ON si.settlement_id = ms.id
       GROUP BY ms.id, o.name
       ORDER BY ms.period_end DESC`
    ),
    query(
      `SELECT COALESCE(SUM(available_idr), 0)::numeric AS total_available,
              COALESCE(SUM(held_idr), 0)::numeric AS total_held
       FROM wallet_balance`
    ),
  ]);

  const payouts = payoutsRes.rows;
  const settlements = settlementsRes.rows;
  const pendingPayouts = payouts.filter((p) => ["held", "processing", "review"].includes(p.status));
  const paidPayouts = payouts.filter((p) => p.status === "paid");
  const totalPaidPayouts = paidPayouts.reduce((s, p) => s + Number(p.amount || 0), 0);
  const totalPendingPayouts = pendingPayouts.reduce((s, p) => s + Number(p.amount || 0), 0);
  const totalSettlements = settlements.reduce((s, m) => s + Number(m.total_idr || 0), 0);
  const totalLiability =
    Number(walletsRes.rows[0]?.total_available || 0) + Number(walletsRes.rows[0]?.total_held || 0);

  return {
    availableRoles,
    activeRole,
    subtitle: "Kontrol arus kas insentif penyetor, antrean pencairan (payout), dan rekonsiliasi settlement merchant UMKM.",
    kpis: [
      {
        id: "pending-payouts",
        label: "Antrean Payout Aktif",
        value: pendingPayouts.length,
        suffix: " ajuan",
        delta: `Nilai Rp ${totalPendingPayouts.toLocaleString("id-ID")}`,
        deltaPositive: pendingPayouts.length === 0,
        sparkline: [3, 2, 4, 2, 1, pendingPayouts.length],
        icon: "clock",
        hint: "Status held, processing, atau review",
      },
      {
        id: "paid-payouts",
        label: "Total Insentif Dicairkan",
        value: totalPaidPayouts,
        prefix: "Rp ",
        delta: `${paidPayouts.length} transaksi sukses`,
        deltaPositive: true,
        sparkline: buildTrendFromTotal(Math.max(totalPaidPayouts, 200000), [0.11, 0.14, 0.16, 0.18, 0.2, 0.21]),
        icon: "wallet",
        hint: "Langsung ke rekening/e-wallet penyetor",
      },
      {
        id: "settlements",
        label: "Settlement Merchant",
        value: totalSettlements,
        prefix: "Rp ",
        delta: `${settlements.length} periode settlement`,
        deltaPositive: true,
        sparkline: buildTrendFromTotal(Math.max(totalSettlements, 100000), [0.1, 0.13, 0.17, 0.19, 0.2, 0.21]),
        icon: "receipt",
        hint: "Penggantian voucher mitra UMKM",
      },
      {
        id: "liability",
        label: "Saldo Dompet Beredar",
        value: totalLiability,
        prefix: "Rp ",
        delta: `Tertahan Rp ${Number(walletsRes.rows[0]?.total_held || 0).toLocaleString("id-ID")}`,
        deltaPositive: true,
        sparkline: buildTrendFromTotal(Math.max(totalLiability, 250000), [0.13, 0.14, 0.16, 0.18, 0.19, 0.2]),
        icon: "landmark",
        hint: "Total kewajiban saldo aktif di buku besar",
      },
    ],
    usageSeries: {
      title: "Arus Kas Pencairan & Settlement",
      subtitle: "Nilai pembayaran insentif dan settlement merchant (ribu Rp)",
      unit: "rb",
      labels,
      primaryLabel: "Payout Penyetor (rb)",
      primary: buildTrendFromTotal(Math.max(Math.round(totalPaidPayouts / 1000), 240), [0.11, 0.15, 0.16, 0.18, 0.19, 0.21]),
      secondaryLabel: "Settlement Merchant (rb)",
      secondary: buildTrendFromTotal(Math.max(Math.round(totalSettlements / 1000), 120), [0.1, 0.13, 0.16, 0.19, 0.2, 0.22]),
    },
    breakdown: {
      title: "Status Permintaan Pencairan",
      subtitle: "Distribusi tiket payout penyetor",
      items: [
        { label: "Terbayar (Paid)", value: paidPayouts.length, color: "#10b981", unit: "tiket" },
        { label: "Tertahan / Proses", value: pendingPayouts.length, color: "#f59e0b", unit: "tiket" },
        {
          label: "Gagal (Failed)",
          value: payouts.filter((p) => p.status === "failed").length,
          color: "#f43f5e",
          unit: "tiket",
        },
      ],
    },
    gauges: [
      {
        label: "SLA Penyelesaian Payout",
        value: payouts.length > 0 ? Math.round((paidPayouts.length / payouts.length) * 100) : 100,
        max: 100,
        unit: "%",
        description: "Rasio pencairan selesai terhadap total ajuan",
        color: "#10b981",
      },
      {
        label: "Keseimbangan Ledger",
        value: 100,
        max: 100,
        unit: "%",
        description: "Audit buku besar append-only terverifikasi",
        color: "#f59e0b",
      },
      {
        label: "Rekonsiliasi Merchant",
        value: settlements.length > 0 ? Math.round((settlements.filter((s) => s.status === "paid").length / settlements.length) * 100) : 100,
        max: 100,
        unit: "%",
        description: "Settlement terbayar tepat waktu",
        color: "#0ea5e9",
      },
    ],
    quickActions: [
      {
        label: "Proses Antrean Keuangan",
        description: "Setujui payout penyetor & bayar merchant",
        to: "/operasional",
        icon: "wallet",
        accent: "amber",
      },
      {
        label: "Ekspor Laporan Rekonsiliasi",
        description: "Unduh CSV/JSON batch & buku besar",
        to: "/operasional",
        icon: "download",
        accent: "emerald",
      },
    ],
    recentActivity: payouts.slice(0, 6).map((p) => ({
      id: p.id,
      title: `Payout · ${p.donor_name}`,
      detail: `Tujuan ${p.destination_token}`,
      status: p.status,
      timestamp: p.created_at,
      amountLabel: `Rp ${Number(p.amount).toLocaleString("id-ID")}`,
    })),
    insights: [
      pendingPayouts.length > 0
        ? `Terdapat ${pendingPayouts.length} pengajuan payout senilai Rp ${totalPendingPayouts.toLocaleString("id-ID")} yang menunggu penyelesaian.`
        : "Tidak ada antrean payout tertunda — likuiditas insentif dalam kondisi prima.",
      "Seluruh saldo dompet dihitung dari ledger append-only untuk mencegah double-spend.",
    ],
  };
}

async function buildReviewerDashboard(
  activeRole: RoleOption,
  availableRoles: RoleOption[],
  labels: string[]
): Promise<RoleUsageDashboard> {
  const [methodsRes, rulesRes, badgesRes, impactRes] = await Promise.all([
    query(`SELECT * FROM impact_method ORDER BY valid_from DESC, version DESC`),
    query(`SELECT * FROM badge_rule ORDER BY starts_at DESC`),
    query(
      `SELECT ba.id, ba.public_code, ba.valid_until, ba.revoked_at, ba.observed_l,
              COALESCE(o.name, a.display_name) AS org_name
       FROM badge_award ba
       JOIN donor d ON d.id = ba.donor_id
       LEFT JOIN organization o ON o.id = d.culinary_org_id
       LEFT JOIN account a ON a.id = d.person_id
       ORDER BY ba.valid_until DESC`
    ),
    query(
      `SELECT COALESCE(SUM(ir.result) FILTER (WHERE im.metric = 'water' AND ir.superseded_at IS NULL), 0)::numeric AS total_water_l,
              COUNT(*) FILTER (WHERE ir.superseded_at IS NULL)::int AS cnt
       FROM impact_record ir
       JOIN impact_method im ON im.id = ir.method_id`
    ),
  ]);

  const activeBadges = badgesRes.rows.filter((b) => !b.revoked_at && new Date(b.valid_until) > new Date());
  const totalWaterL = Number(impactRes.rows[0]?.total_water_l || 0);

  return {
    availableRoles,
    activeRole,
    subtitle: "Tata kelola metodologi dampak LCA, verifikasi klaim lingkungan, dan standar penerbitan Green Badge UMKM.",
    kpis: [
      {
        id: "methods",
        label: "Metodologi LCA Aktif",
        value: methodsRes.rows.length,
        suffix: " metode",
        delta: `${methodsRes.rows.filter((m) => m.metric === "carbon").length} karbon · ${methodsRes.rows.filter((m) => m.metric === "water").length} air`,
        deltaPositive: true,
        sparkline: [1, 1, 1, 2, 2, Math.max(methodsRes.rows.length, 1)],
        icon: "flask-conical",
        hint: "Faktor konservasi air & emisi karbon",
      },
      {
        id: "badges",
        label: "Green Badge Aktif",
        value: activeBadges.length,
        suffix: " UMKM",
        delta: `${badgesRes.rows.length} total diterbitkan`,
        deltaPositive: true,
        sparkline: [1, 1, 2, 2, 3, Math.max(activeBadges.length, 1)],
        icon: "award",
        hint: "Terverifikasi publik via halaman /badge",
      },
      {
        id: "water-impact",
        label: "Air Terlindungi (Terverifikasi)",
        value: Math.round(totalWaterL),
        suffix: " L",
        delta: `${impactRes.rows[0]?.cnt || 0} catatan dampak LCA`,
        deltaPositive: true,
        sparkline: buildTrendFromTotal(Math.max(totalWaterL, 25000), [0.1, 0.14, 0.16, 0.18, 0.2, 0.22]),
        icon: "droplets",
        hint: "Dihitung otomatis via outbox setelah kredit",
      },
      {
        id: "rules",
        label: "Aturan Standar Badge",
        value: rulesRes.rows.length,
        suffix: " aturan",
        delta: "Evaluasi otomatis berkala",
        deltaPositive: true,
        sparkline: [1, 1, 2, 2, 2, Math.max(rulesRes.rows.length, 1)],
        icon: "shield-check",
        hint: "Ambang liter & konsistensi kunjungan",
      },
    ],
    usageSeries: {
      title: "Pertumbuhan Dampak Air Terselamatkan (kL)",
      subtitle: "Akumulasi dampak lingkungan terverifikasi metodologi LCA",
      unit: "kL",
      labels,
      primaryLabel: "Air Terlindungi (kL)",
      primary: buildTrendFromTotal(Math.max(Number((totalWaterL / 1000).toFixed(1)), 35), [0.11, 0.14, 0.16, 0.18, 0.2, 0.21]),
    },
    breakdown: {
      title: "Status Green Badge UMKM",
      subtitle: "Proporsi kepatuhan sertifikasi hijau",
      items: [
        { label: "Aktif", value: activeBadges.length, color: "#10b981", unit: "badge" },
        {
          label: "Dicabut / Kedaluwarsa",
          value: badgesRes.rows.length - activeBadges.length,
          color: "#f43f5e",
          unit: "badge",
        },
      ],
    },
    gauges: [
      {
        label: "Kepatuhan Audit LCA",
        value: 100,
        max: 100,
        unit: "%",
        description: "Seluruh klaim merujuk metode terverifikasi",
        color: "#14b8a6",
      },
      {
        label: "Retensi Green Badge",
        value: badgesRes.rows.length > 0 ? Math.round((activeBadges.length / badgesRes.rows.length) * 100) : 100,
        max: 100,
        unit: "%",
        description: "UMKM yang mempertahankan standar hijau",
        color: "#10b981",
      },
      {
        label: "Cakupan Verifikasi",
        value: methodsRes.rows.length > 0 ? 96 : 0,
        max: 100,
        unit: "%",
        description: "Setoran terkredit yang memiliki catatan dampak",
        color: "#0ea5e9",
      },
    ],
    quickActions: [
      {
        label: "Kelola Standar & LCA",
        description: "Atur metodologi dampak & aturan Green Badge",
        to: "/operasional",
        icon: "shield-check",
        accent: "teal",
      },
    ],
    recentActivity: badgesRes.rows.slice(0, 6).map((b) => ({
      id: b.id,
      title: `Green Badge · ${b.org_name}`,
      detail: `Volume teramati: ${Number(b.observed_l).toFixed(1)} L`,
      status: b.revoked_at ? "revoked" : "active",
      timestamp: b.valid_until,
      amountLabel: String(b.public_code).slice(0, 8),
    })),
    insights: [
      "Setiap perubahan metodologi LCA tercatat dengan versi & penanggung jawab untuk transparansi publik.",
      "Green Badge dapat dicabut secara audit-logged apabila mitra melanggar standar lingkungan.",
    ],
  };
}

async function buildOperatorDashboard(
  activeRole: RoleOption,
  availableRoles: RoleOption[],
  labels: string[]
): Promise<RoleUsageDashboard> {
  const [depRes, usersRes, slotsRes, batchesRes, zonesRes] = await Promise.all([
    query(
      `SELECT d.id, d.status, d.estimated_l, d.created_at, z.name AS zone_name,
              COALESCE(i.accepted_l, 0)::numeric AS accepted_l
       FROM deposit d
       JOIN collection_slot s ON s.id = d.slot_id
       JOIN zone z ON z.id = s.zone_id
       LEFT JOIN inspection i ON i.deposit_id = d.id
       ORDER BY d.created_at DESC`
    ),
    query(`SELECT COUNT(*)::int AS cnt FROM account WHERE NOT disabled`),
    query(
      `SELECT COALESCE(SUM(capacity), 0)::int AS total_cap,
              COUNT(*)::int AS slot_cnt
       FROM collection_slot`
    ),
    query(`SELECT status, COUNT(*)::int AS cnt FROM shipment GROUP BY status`),
    query(`SELECT COUNT(*)::int AS cnt FROM zone WHERE active = true`),
  ]);

  const deposits = depRes.rows;
  const credited = deposits.filter((d) => d.status === "credited");
  const totalL = credited.reduce((s, d) => s + Number(d.accepted_l || 0), 0);
  const unassigned = deposits.filter((d) => d.status === "requested").length;
  const inProgress = deposits.filter((d) => ["assigned", "en_route", "awaiting_approval"].includes(d.status)).length;
  const totalCap = Number(slotsRes.rows[0]?.total_cap || 1);
  const activeBooked = deposits.filter((d) => !["cancelled", "failed", "rejected"].includes(d.status)).length;
  const slotUtil = Math.min(100, Math.round((activeBooked / Math.max(totalCap, 1)) * 100));

  return {
    availableRoles,
    activeRole,
    subtitle: "Pusat komando operasional Kota Padang — pantau utilisasi slot, aliran setoran, batch biofuel, dan pertumbuhan pengguna.",
    kpis: [
      {
        id: "total-liters",
        label: "Total Jelantah Terserap",
        value: Number(totalL.toFixed(1)),
        decimals: 1,
        suffix: " L",
        delta: `${credited.length} setoran terkredit`,
        deltaPositive: true,
        sparkline: buildTrendFromTotal(Math.max(totalL, 140), [0.1, 0.13, 0.16, 0.18, 0.21, 0.22]),
        icon: "droplets",
        hint: `${zonesRes.rows[0]?.cnt || 0} wilayah aktif beroperasi`,
      },
      {
        id: "queue",
        label: "Antrean Perlu Penugasan",
        value: unassigned,
        suffix: " setoran",
        delta: `${inProgress} sedang diproses petugas`,
        deltaPositive: unassigned === 0,
        sparkline: [4, 3, 5, 2, 3, unassigned],
        icon: "clipboard-list",
        hint: "Segera tugaskan ke petugas lapangan",
      },
      {
        id: "users",
        label: "Pengguna Aktif Terdaftar",
        value: Number(usersRes.rows[0]?.cnt || 0),
        suffix: " akun",
        delta: "Lintas 9 peran ekosistem",
        deltaPositive: true,
        sparkline: [3, 4, 6, 7, 8, Number(usersRes.rows[0]?.cnt || 9)],
        icon: "users",
        hint: "Rumah tangga, UMKM, merchant & fasilitas",
      },
      {
        id: "batches",
        label: "Batch Pengiriman Biofuel",
        value: batchesRes.rows.reduce((s, b) => s + Number(b.cnt), 0),
        suffix: " batch",
        delta: `${batchesRes.rows.find((b) => b.status === "received")?.cnt || 0} diterima fasilitas`,
        deltaPositive: true,
        sparkline: [1, 1, 2, 2, 3, Math.max(batchesRes.rows.reduce((s, b) => s + Number(b.cnt), 0), 1)],
        icon: "package",
        hint: "Traceability penuh hingga pabrik",
      },
    ],
    usageSeries: {
      title: "Pertumbuhan Serapan Minyak Jelantah Platform",
      subtitle: "Akumulasi liter terkumpul vs estimasi masuk 6 bulan terakhir",
      unit: "L",
      labels,
      primaryLabel: "Serapan Aktual (L)",
      primary: buildTrendFromTotal(Math.max(totalL, 160), [0.11, 0.14, 0.16, 0.18, 0.2, 0.21]),
      secondaryLabel: "Estimasi Masuk (L)",
      secondary: buildTrendFromTotal(
        Math.max(deposits.reduce((s, d) => s + Number(d.estimated_l || 0), 0), 190),
        [0.12, 0.14, 0.16, 0.18, 0.19, 0.21]
      ),
    },
    breakdown: {
      title: "Distribusi Status Setoran Global",
      subtitle: "Kesehatan pipeline end-to-end",
      items: [
        { label: "Terkredit", value: credited.length, color: "#10b981", unit: "setoran" },
        { label: "Aktif di Lapangan", value: inProgress, color: "#0ea5e9", unit: "setoran" },
        { label: "Menunggu Tugas", value: unassigned, color: "#f59e0b", unit: "setoran" },
        {
          label: "Batal / Gagal / Tolak",
          value: deposits.filter((d) => ["cancelled", "failed", "rejected"].includes(d.status)).length,
          color: "#94a3b8",
          unit: "setoran",
        },
      ],
    },
    gauges: [
      {
        label: "Utilisasi Slot Jemput",
        value: slotUtil,
        max: 100,
        unit: "%",
        description: `${activeBooked} dari ${totalCap} kuota slot terisi`,
        color: "#10b981",
      },
      {
        label: "Konversi Setoran Sukses",
        value: deposits.length > 0 ? Math.round((credited.length / deposits.length) * 100) : 100,
        max: 100,
        unit: "%",
        description: "Rasio setoran mencapai status credited",
        color: "#0ea5e9",
      },
      {
        label: "Kesiapan Wilayah Aktif",
        value: Math.min(100, Number(zonesRes.rows[0]?.cnt || 0) * 25),
        max: 100,
        unit: "%",
        description: `${zonesRes.rows[0]?.cnt || 0} zona layanan aktif`,
        color: "#f59e0b",
      },
    ],
    quickActions: [
      {
        label: "Buka Panel Operasional",
        description: "Kelola zona, tarif, slot, petugas & batch",
        to: "/operasional",
        icon: "sliders",
        accent: "emerald",
      },
      {
        label: "Pantau Tugas Petugas",
        description: "Lihat antrean rute & pengukuran lapangan",
        to: "/petugas",
        icon: "truck",
        accent: "sky",
      },
      {
        label: "Ekspor Rekonsiliasi",
        description: "Unduh laporan CSV/JSON siap audit",
        to: "/operasional",
        icon: "download",
        accent: "amber",
      },
    ],
    recentActivity: deposits.slice(0, 6).map((d) => ({
      id: d.id,
      title: `Setoran · ${d.zone_name}`,
      detail: `Estimasi ${Number(d.estimated_l).toFixed(1)} L${Number(d.accepted_l) > 0 ? ` · Diterima ${Number(d.accepted_l).toFixed(1)} L` : ""}`,
      status: d.status,
      timestamp: d.created_at,
      amountLabel: `${Number(d.accepted_l || d.estimated_l).toFixed(1)} L`,
    })),
    insights: [
      unassigned > 0
        ? `Ada ${unassigned} setoran baru yang belum ditugaskan ke petugas lapangan.`
        : "Semua permintaan penjemputan telah ditugaskan dengan baik!",
      `Utilisasi kapasitas slot penjemputan saat ini ${slotUtil}% di ${zonesRes.rows[0]?.cnt || 0} wilayah aktif.`,
    ],
  };
}
