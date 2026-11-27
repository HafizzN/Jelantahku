export interface DummyAccountInfo {
  roleLabel: string;
  roleKey: string;
  displayName: string;
  email: string;
  password: string;
  organization?: string;
  description: string;
}

export const DUMMY_ACCOUNTS: DummyAccountInfo[] = [
  {
    roleLabel: "Operator Utama (All Ops)",
    roleKey: "operator",
    displayName: "Nadia Putri (Operator)",
    email: "operator@jelantahku.id",
    password: "Password123!",
    organization: "Operator JelantahKu Kota Padang",
    description:
      "Akses penuh panel Operasional: kelola wilayah, tarif, slot, penugasan petugas, batch pengiriman, keuangan, dan metodologi.",
  },
  {
    roleLabel: "Petugas Lapangan (Collector)",
    roleKey: "collector",
    displayName: "Dedi Kurniawan (Petugas Lapangan)",
    email: "petugas@jelantahku.id",
    password: "Password123!",
    organization: "Operator JelantahKu Kota Padang",
    description:
      "Akses panel Petugas: melihat tugas jemput aktif, rute, alamat penyetor privat, dan input pengukuran volumetrik minyak.",
  },
  {
    roleLabel: "Penyetor Rumah Tangga (Household)",
    roleKey: "household",
    displayName: "Siti Rahmah (Rumah Tangga)",
    email: "siti@jelantahku.id",
    password: "Password123!",
    description:
      "Akses Penyetor: cek tarif per liter, pesan slot penjemputan, pantau dompet rupiah & Green Points, dan tukar voucher.",
  },
  {
    roleLabel: "Pemilik UMKM Kuliner (Owner)",
    roleKey: "culinary_owner",
    displayName: "H. Ridwan (Pemilik RM Lamun Ombak)",
    email: "pemilik.kuliner@jelantahku.id",
    password: "Password123!",
    organization: "RM Lamun Ombak Jaya",
    description:
      "Akses Usaha: kelola staf dapur, pesan setoran atas nama rumah makan, cairkan saldo dompet usaha, dan klaim Green Badge.",
  },
  {
    roleLabel: "Staf Dapur UMKM Kuliner (Staff)",
    roleKey: "culinary_staff",
    displayName: "Andi Saputra (Staf Dapur RM)",
    email: "staf.kuliner@jelantahku.id",
    password: "Password123!",
    organization: "RM Lamun Ombak Jaya",
    description:
      "Akses Staf Dapur: memesan penjemputan setoran usaha & menyetujui hasil ukur petugas di tempat, tanpa akses pencairan saldo.",
  },
  {
    roleLabel: "Merchant Mitra UMKM (Merchant)",
    roleKey: "merchant",
    displayName: "Hj. Yuliana (Merchant Sembako Berkah)",
    email: "merchant@jelantahku.id",
    password: "Password123!",
    organization: "Toko Sembako Berkah Minang",
    description:
      "Akses panel Merchant: buat promo voucher, pantau stok poin, scan/validasi token QR pelanggan, dan lihat rekap settlement.",
  },
  {
    roleLabel: "Fasilitas Pengolah Biofuel (Processor)",
    roleKey: "processor",
    displayName: "Ir. Hendra Wijaya (Fasilitas Biofuel)",
    email: "fasilitas@jelantahku.id",
    password: "Password123!",
    organization: "PT Sumatra Bioenergi Lestari",
    description:
      "Akses panel Fasilitas: periksa manifest pengiriman batch, catat liter diterima/ditolak, konfirmasi konversi biofuel, dan unggah tanda terima.",
  },
  {
    roleLabel: "Petugas Keuangan (Finance)",
    roleKey: "finance",
    displayName: "Arif Rahman (Keuangan)",
    email: "keuangan@jelantahku.id",
    password: "Password123!",
    organization: "Operator JelantahKu Kota Padang",
    description:
      "Akses Keuangan: validasi & selesaikan pencairan dana penyetor (payout) serta bayar penggantian voucher merchant mitra.",
  },
  {
    roleLabel: "Penelaah Standar & Lingkungan (Reviewer)",
    roleKey: "reviewer",
    displayName: "Dr. Maya Sari (Penelaah)",
    email: "penelaah@jelantahku.id",
    password: "Password123!",
    organization: "Operator JelantahKu Kota Padang",
    description:
      "Akses Penelaah: atur standar penerbitan Green Badge dan verifikasi metodologi dampak LCA (air & reduksi karbon).",
  },
];
