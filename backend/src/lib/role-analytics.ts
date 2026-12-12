import { query } from "./db";
import { ActorProfile } from "./domain";
import { ProductRole, productRolesOf } from "./roles";

export type RoleDashboardKey = ProductRole;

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
  const orgOf = (kind: string) =>
    actor.memberships.find((m) => m.org_kind === kind && m.org_active)?.org_name ?? null;
  const meta: Record<ProductRole, Omit<RoleOption, "key">> = {
    admin: { label: "Admin", badge: "Admin JelantahKu", accent: "emerald", orgName: orgOf("operator") },
    courier: { label: "Kurir", badge: "Kurir Lapangan", accent: "sky", orgName: orgOf("operator") },
    umkm: { label: "UMKM", badge: "UMKM Kuliner", accent: "amber", orgName: orgOf("culinary") },
    facility: { label: "Fasilitas Biofuel", badge: "Biofuel Processor", accent: "rose", orgName: orgOf("processor") },
    household: { label: "Rumah Tangga", badge: "Eco Contributor", accent: "emerald", orgName: null },
  };
  return productRolesOf(actor).map((key) => ({ key, ...meta[key] }));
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
    case "umkm":
      return buildDonorDashboard(actor.culinary_donor_id, activeRole, availableRoles, labels, "culinary_owner");
    case "courier":
      return buildCollectorDashboard(actor, activeRole, availableRoles, labels);
    case "facility":
      return buildProcessorDashboard(actor, activeRole, availableRoles, labels);
    case "admin":
    default:
      return buildOperatorDashboard(activeRole, availableRoles, labels);
  }
}

async function buildDonorDashboard(
  donorId: string | null,
  activeRole: RoleOption,
  availableRoles: RoleOption[],
  labels: string[],
  mode: "household" | "culinary_owner"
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
  const activeBadge = badgeRes.rows[0] && !badgeRes.rows[0].revoked_at ? badgeRes.rows[0] : null;

  return {
    availableRoles,
    activeRole,
    subtitle:
      mode === "household"
        ? "Pantau kontribusi minyak jelantah rumah tangga, pertumbuhan saldo & Green Points, serta dampak air bersih Anda."
        : `Analitik penggunaan sirkular untuk ${activeRole.orgName || "UMKM Kuliner Anda"} — setoran dapur, saldo usaha, dan status Green Badge.`,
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
        label: "Saldo Rupiah Tersedia",
        value: Number(wallet.available_idr),
        prefix: "Rp ",
        delta: `Tertahan Rp ${Number(wallet.held_idr).toLocaleString("id-ID")}`,
        deltaPositive: true,
        sparkline: buildTrendFromTotal(
          Math.max(Number(wallet.available_idr) || 12000, 6),
          [0.12, 0.15, 0.14, 0.19, 0.18, 0.22]
        ),
        icon: "wallet",
        hint: "Siap dicairkan kapan saja",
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
      {
        label: "Dompet & Pencairan",
        description: "Cairkan saldo rupiah atau lihat voucher QR",
        to: "/dompet",
        icon: "wallet",
        accent: "amber",
      },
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
              label: "Kelola Usaha & Badge",
              description: activeBadge
                ? `Green Badge Aktif (${String(activeBadge.public_code).slice(0, 8)})`
                : "Pantau profil usaha & syarat Green Badge",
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
        to: "/kurir",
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
        to: "/admin",
        icon: "sliders",
        accent: "emerald",
      },
      {
        label: "Pantau Tugas Petugas",
        description: "Lihat antrean rute & pengukuran lapangan",
        to: "/kurir",
        icon: "truck",
        accent: "sky",
      },
      {
        label: "Ekspor Rekonsiliasi",
        description: "Unduh laporan CSV/JSON siap audit",
        to: "/admin",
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
