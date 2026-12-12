import type { ProductRole } from "./roles";

export interface DummyAccountInfo {
  roleLabel: string;
  roleKey: ProductRole;
  displayName: string;
  email: string;
  password: string;
  organization?: string;
  description: string;
}

const DEMO_PASSWORD = "Password123!";

export const DUMMY_ACCOUNTS: DummyAccountInfo[] = [
  {
    roleLabel: "Admin",
    roleKey: "admin",
    displayName: "Nadia Putri (Admin)",
    email: "admin@jelantahku.id",
    password: DEMO_PASSWORD,
    organization: "Operator JelantahKu Kota Padang",
    description:
      "Pantau bisnis, lihat semua setoran, proses penarikan dana, kelola & validasi voucher, atur harga dan parameter bisnis, serta kelola titik pengumpulan, reward, dan akun staf.",
  },
  {
    roleLabel: "Kurir",
    roleKey: "courier",
    displayName: "Dedi Kurniawan (Kurir)",
    email: "kurir@jelantahku.id",
    password: DEMO_PASSWORD,
    organization: "Operator JelantahKu Kota Padang",
    description: "Antrean tugas jemput dan validasi lapangan (ukur liter minyak).",
  },
  {
    roleLabel: "Rumah Tangga",
    roleKey: "household",
    displayName: "Siti Rahmah (Rumah Tangga)",
    email: "siti@jelantahku.id",
    password: DEMO_PASSWORD,
    description: "Setor jelantah, pantau dompet rupiah & Green Points, dan tukar reward.",
  },
  {
    roleLabel: "UMKM",
    roleKey: "umkm",
    displayName: "H. Ridwan (RM Lamun Ombak)",
    email: "umkm@jelantahku.id",
    password: DEMO_PASSWORD,
    organization: "RM Lamun Ombak Jaya",
    description:
      "Seperti rumah tangga, ditambah profil usaha dan Green Merchant Badge.",
  },
  {
    roleLabel: "Fasilitas Biofuel",
    roleKey: "facility",
    displayName: "Ir. Hendra Wijaya (Fasilitas Biofuel)",
    email: "fasilitas@jelantahku.id",
    password: DEMO_PASSWORD,
    organization: "PT Sumatra Bioenergi Lestari",
    description:
      "Periksa manifest batch, catat liter diterima/ditolak, dan unggah tanda terima.",
  },
];
