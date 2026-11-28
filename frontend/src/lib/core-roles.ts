export interface CoreDemoRole {
  roleKey: "household" | "culinary_owner" | "collector" | "merchant" | "operator";
  roleLabel: string;
  shortLabel: string;
  displayName: string;
  email: string;
  password: string;
  description: string;
}

export const CORE_DEMO_ROLES: CoreDemoRole[] = [
  {
    roleKey: "household",
    roleLabel: "Penyetor Rumah Tangga",
    shortLabel: "Rumah Tangga",
    displayName: "Siti Rahmah",
    email: "siti@jelantahku.id",
    password: "Password123!",
    description: "Setor minyak jelantah, pantau saldo rupiah, Green Points, voucher QR & dampak lingkungan.",
  },
  {
    roleKey: "culinary_owner",
    roleLabel: "UMKM Kuliner",
    shortLabel: "UMKM Kuliner",
    displayName: "H. Ridwan · RM Lamun Ombak",
    email: "pemilik.kuliner@jelantahku.id",
    password: "Password123!",
    description: "Kelola setoran dapur usaha, tim staf, pencairan saldo bisnis, dan sertifikasi Green Badge.",
  },
  {
    roleKey: "collector",
    roleLabel: "Petugas Lapangan",
    shortLabel: "Petugas",
    displayName: "Dedi Kurniawan",
    email: "petugas@jelantahku.id",
    password: "Password123!",
    description: "Kelola rute jemput harian, kapasitas armada, dan input pengukuran volumetrik di lokasi.",
  },
  {
    roleKey: "merchant",
    roleLabel: "Merchant Mitra",
    shortLabel: "Merchant",
    displayName: "Hj. Yuliana · Toko Sembako",
    email: "merchant@jelantahku.id",
    password: "Password123!",
    description: "Buat promo Green Points, validasi token QR pelanggan di kasir, dan pantau settlement.",
  },
  {
    roleKey: "operator",
    roleLabel: "Operator & Admin",
    shortLabel: "Operator",
    displayName: "Nadia Putri · Kota Padang",
    email: "operator@jelantahku.id",
    password: "Password123!",
    description: "Pusat komando wilayah, tarif, slot jemput, penugasan petugas, payout, batch biofuel & LCA.",
  },
];
