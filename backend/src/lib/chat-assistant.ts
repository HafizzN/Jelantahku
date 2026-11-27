import { query } from "./db";
import { ActorProfile, getPilotMetricsAndDashboard } from "./domain";

export interface ChatResponse {
  reply: string;
  suggestions: string[];
  actionLink?: {
    label: string;
    to: string;
  };
  timestamp: string;
}

export async function handleChatMessage(
  messageRaw: string,
  actor: ActorProfile | null
): Promise<ChatResponse> {
  const msg = String(messageRaw || "").trim();
  const q = msg.toLowerCase();
  const now = new Date().toISOString();

  if (!msg) {
    return {
      reply:
        "Halo! Saya **JelaBot**, asisten pintar JelantahKu. Tanyakan soal tarif per liter, saldo & Green Points, jadwal setor, promo UMKM, atau simulasi dampak lingkungan!",
      suggestions: [
        "Cek tarif per liter",
        "Hitung 15 liter jelantah",
        "Promo UMKM aktif",
        "Cara dapat Green Badge",
      ],
      timestamp: now,
    };
  }

  // 1. Simulator perhitungan volume jika user menyebut angka + liter (mis. "15 liter" atau "20L")
  const literMatch = q.match(/(\d+(?:[.,]\d+)?)\s*(?:liter|ltr|\bl\b)/i);
  if (literMatch && (q.includes("hitung") || q.includes("berapa") || q.includes("estimasi") || q.includes("dapat") || q.includes("simulasi"))) {
    const liters = Number(literMatch[1].replace(",", "."));
    const rateRes = await query(
      `SELECT cash_per_l, points_per_l FROM rate_plan WHERE starts_at <= now() ORDER BY starts_at DESC LIMIT 1`
    );
    const cashPerL = Number(rateRes.rows[0]?.cash_per_l || 5500);
    const pointsPerL = Number(rateRes.rows[0]?.points_per_l || 10);
    const cash = Math.round(liters * cashPerL);
    const pts = Math.floor(liters * pointsPerL);
    const water = Math.round(liters * 1000);
    const co2 = (liters * 2.52).toFixed(1);

    return {
      reply:
        `Estimasi untuk **${liters} liter** minyak jelantah:\n` +
        `• Insentif Tunai: **Rp ${cash.toLocaleString("id-ID")}** (Rp ${cashPerL.toLocaleString("id-ID")}/L)\n` +
        `• Green Points: **${pts} pts**\n` +
        `• Air Bersih Terlindungi: **~${water.toLocaleString("id-ID")} liter**\n` +
        `• Reduksi Emisi CO₂e: **~${co2} kg**`,
      suggestions: ["Pesan penjemputan sekarang", "Cek promo UMKM", "Cek wilayah aktif"],
      actionLink: { label: "Pesan Penjemputan", to: actor ? "/setor/baru" : "/masuk" },
      timestamp: now,
    };
  }

  // 2. Cek saldo / dompet / poin
  if (q.includes("saldo") || q.includes("dompet") || q.includes("poin") || q.includes("wallet") || q.includes("payout") || q.includes("cair")) {
    if (!actor) {
      return {
        reply:
          "Untuk melihat saldo rupiah & Green Points real-time Anda, silakan masuk terlebih dahulu (bisa 1 klik dengan akun Demo 9 Role!).",
        suggestions: ["Cek tarif per liter", "Promo UMKM aktif", "Dampak pilot Padang"],
        actionLink: { label: "Masuk / Coba Demo", to: "/masuk" },
        timestamp: now,
      };
    }
    const donorId = actor.culinary_donor_id || actor.personal_donor_id;
    const balRes = donorId
      ? await query(`SELECT * FROM wallet_balance WHERE donor_id = $1`, [donorId])
      : { rows: [] };
    const bal = balRes.rows[0] || { available_idr: 0, held_idr: 0, available_points: 0 };

    return {
      reply:
        `Ringkasan dompet **${actor.display_name}**:\n` +
        `• Saldo Tersedia: **Rp ${Number(bal.available_idr).toLocaleString("id-ID")}**\n` +
        `• Saldo Tertahan (Payout): **Rp ${Number(bal.held_idr).toLocaleString("id-ID")}**\n` +
        `• Green Points Aktif: **${Number(bal.available_points)} pts**\n\n` +
        `Anda bisa mencairkan saldo kapan saja atau menukar poin menjadi voucher QR UMKM.`,
      suggestions: ["Promo UMKM aktif", "Status setoran saya", "Buka dashboard role"],
      actionLink: { label: "Buka Dompet & Voucher", to: "/dompet" },
      timestamp: now,
    };
  }

  // 3. Cek tarif & wilayah layanan
  if (q.includes("tarif") || q.includes("harga") || q.includes("wilayah") || q.includes("zona") || q.includes("area") || q.includes("minimum")) {
    const ratesRes = await query(
      `SELECT DISTINCT ON (z.id) z.name AS zone_name, r.cash_per_l, r.points_per_l, r.min_l
       FROM zone z
       JOIN rate_plan r ON r.zone_id = z.id
       WHERE z.active = true AND r.starts_at <= now()
       ORDER BY z.id, r.starts_at DESC`
    );
    if (ratesRes.rowCount === 0) {
      return {
        reply:
          "Saat ini belum ada tarif wilayah aktif di basis data. Klik **Seed Data Demo** di halaman Masuk untuk mengisi data wilayah Kota Padang secara instan!",
        suggestions: ["Buka halaman Masuk", "Hitung 10 liter jelantah"],
        actionLink: { label: "Seed Data Demo", to: "/masuk" },
        timestamp: now,
      };
    }
    const lines = ratesRes.rows
      .slice(0, 5)
      .map(
        (r) =>
          `• **${r.zone_name}**: Rp ${Number(r.cash_per_l).toLocaleString("id-ID")}/L + ${r.points_per_l} pts/L (min. ${Number(r.min_l)} L)`
      )
      .join("\n");

    return {
      reply: `Tarif resmi penjemputan JelantahKu yang berlaku saat ini:\n${lines}`,
      suggestions: ["Hitung 15 liter jelantah", "Pesan penjemputan", "Promo UMKM aktif"],
      actionLink: { label: "Cek Slot & Setor Baru", to: actor ? "/setor/baru" : "/masuk" },
      timestamp: now,
    };
  }

  // 4. Cek promo / katalog / voucher / merchant
  if (q.includes("promo") || q.includes("voucher") || q.includes("katalog") || q.includes("tukar") || q.includes("merchant")) {
    const offersRes = await query(
      `SELECT o.title, o.price_points, o.remaining, org.name AS merchant_name
       FROM offer o
       JOIN organization org ON org.id = o.merchant_id
       WHERE o.active = true AND o.remaining > 0
       ORDER BY o.price_points ASC
       LIMIT 4`
    );
    if (offersRes.rowCount === 0) {
      return {
        reply: "Belum ada promo aktif saat ini. Cek kembali katalog secara berkala ya!",
        suggestions: ["Cek tarif per liter", "Cek saldo saya"],
        actionLink: { label: "Lihat Katalog", to: "/katalog" },
        timestamp: now,
      };
    }
    const list = offersRes.rows
      .map(
        (o) =>
          `• **${o.title}** (${o.merchant_name}) — **${o.price_points} pts** (sisa ${o.remaining})`
      )
      .join("\n");

    return {
      reply: `Berikut promo UMKM aktif yang bisa Anda tukarkan dengan Green Points:\n${list}`,
      suggestions: ["Cek saldo & poin saya", "Cek tarif per liter"],
      actionLink: { label: "Buka Katalog Promo", to: "/katalog" },
      timestamp: now,
    };
  }

  // 5. Status setoran / penjemputan
  if (q.includes("setor") || q.includes("jemput") || q.includes("status") || q.includes("riwayat")) {
    if (!actor) {
      return {
        reply:
          "Cara setor di JelantahKu sangat mudah:\n1. Pilih wilayah & slot jemput di menu **Setor**.\n2. Siapkan minyak jelantah dalam jeriken tertutup (bebas air/sisa makanan).\n3. Petugas mengukur langsung dalam liter.\n4. Setujui hasil ukur → **Saldo Rupiah + Green Points langsung masuk!**",
        suggestions: ["Cek tarif per liter", "Hitung 10 liter jelantah"],
        actionLink: { label: "Masuk untuk Setor", to: "/masuk" },
        timestamp: now,
      };
    }
    const donorIds = [actor.personal_donor_id, actor.culinary_donor_id].filter(Boolean);
    const depRes = donorIds.length
      ? await query(
          `SELECT d.status, d.estimated_l, z.name AS zone_name, d.created_at
           FROM deposit d
           JOIN collection_slot s ON s.id = d.slot_id
           JOIN zone z ON z.id = s.zone_id
           WHERE d.donor_id = ANY($1::uuid[])
           ORDER BY d.created_at DESC
           LIMIT 3`,
          [donorIds]
        )
      : { rows: [] };

    if (depRes.rows.length === 0) {
      return {
        reply:
          "Anda belum memiliki riwayat setoran. Yuk jadwalkan penjemputan pertama Anda agar langsung mendapat Rupiah & Green Points!",
        suggestions: ["Cek tarif per liter", "Hitung 10 liter jelantah"],
        actionLink: { label: "Pesan Penjemputan", to: "/setor/baru" },
        timestamp: now,
      };
    }

    const list = depRes.rows
      .map(
        (d) =>
          `• **${d.zone_name}** (${Number(d.estimated_l).toFixed(1)} L) — status: **${String(d.status).toUpperCase()}**`
      )
      .join("\n");

    return {
      reply: `Status setoran terbaru Anda:\n${list}`,
      suggestions: ["Cek saldo & poin saya", "Buka dashboard role"],
      actionLink: { label: "Kelola Setoran", to: "/setor/baru" },
      timestamp: now,
    };
  }

  // 6. Green Badge / UMKM / Biofuel / Dampak
  if (q.includes("badge") || q.includes("hijau") || q.includes("dampak") || q.includes("biofuel") || q.includes("co2") || q.includes("air") || q.includes("pilot")) {
    const metrics = await getPilotMetricsAndDashboard();
    return {
      reply:
        `Dampak nyata pilot **JelantahKu Kota Padang** saat ini:\n` +
        `• Total Jelantah Terkumpul: **${Number(metrics.collected.total_credited_l).toFixed(1)} L**\n` +
        `• Air Bersih Terlindungi: **${Number(metrics.impact.water.value_l || 0).toLocaleString("id-ID")} L**\n` +
        `• Total Insentif Rupiah: **Rp ${Number(metrics.unit_economics.donor_cash_obligation_idr).toLocaleString("id-ID")}**\n\n` +
        `Untuk **Green Badge UMKM**, rumah makan cukup konsisten menyetor sesuai ambang kunjungan & volume agar otomatis mendapatkan lencana verifikasi publik!`,
      suggestions: ["Hitung 20 liter jelantah", "Cek tarif per liter", "Promo UMKM aktif"],
      actionLink: { label: "Lihat Dashboard Role", to: actor ? "/dashboard" : "/masuk" },
      timestamp: now,
    };
  }

  // 7. Default helpful greeting / guide
  return {
    reply:
      `Hai${actor ? ` **${actor.display_name}**` : ""}! Saya **JelaBot**, siap membantu Anda seputar JelantahKu.\n\n` +
      `Coba tanyakan hal seperti:\n` +
      `• *"Cek tarif per liter"*\n` +
      `• *"Hitung 15 liter jelantah"*\n` +
      `• *"Cek saldo & poin saya"*\n` +
      `• *"Promo UMKM aktif"*`,
    suggestions: [
      "Cek tarif per liter",
      "Hitung 15 liter jelantah",
      "Cek saldo & poin saya",
      "Promo UMKM aktif",
    ],
    actionLink: actor
      ? { label: "Buka Dashboard Role", to: "/dashboard" }
      : { label: "Masuk / Coba 9 Role", to: "/masuk" },
    timestamp: now,
  };
}
