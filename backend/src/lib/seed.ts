import { withTransaction } from "./db";
import { hashPassword } from "./auth";
import { generateVoucherToken } from "./security";
import { DUMMY_ACCOUNTS, type DummyAccountInfo } from "./dummy-accounts";

export { DUMMY_ACCOUNTS, type DummyAccountInfo };

export async function seedDummyData() {
  return withTransaction(async (client) => {
    // 1. Helper to upsert account & credential
    async function upsertAccount(
      displayName: string,
      email: string,
      passwordPlain: string
    ) {
      const normalizedEmail = email.trim().toLowerCase();
      const existing = await client.query<{ id: string }>(
        `SELECT a.id FROM credential c JOIN account a ON a.id = c.account_id WHERE c.email = $1`,
        [normalizedEmail]
      );
      if (existing.rowCount > 0) {
        const id = existing.rows[0].id;
        await client.query(
          `UPDATE account SET display_name = $2, disabled = false WHERE id = $1`,
          [id, displayName]
        );
        await client.query(
          `UPDATE credential SET password_hash = $2, updated_at = now() WHERE account_id = $1`,
          [id, hashPassword(passwordPlain)]
        );
        return id;
      }

      const accRes = await client.query<{ id: string }>(
        `INSERT INTO account (auth_subject, display_name)
         VALUES ($1, $2)
         RETURNING id`,
        [`local:${normalizedEmail}`, displayName]
      );
      const accId = accRes.rows[0].id;
      await client.query(
        `INSERT INTO credential (account_id, email, password_hash)
         VALUES ($1, $2, $3)`,
        [accId, normalizedEmail, hashPassword(passwordPlain)]
      );
      // Ensure personal donor wallet
      await client.query(
        `INSERT INTO donor (person_id, culinary_org_id)
         VALUES ($1, NULL)
         ON CONFLICT (person_id) DO NOTHING`,
        [accId]
      );
      return accId;
    }

    // 2. Helper to upsert organization
    async function upsertOrg(
      name: string,
      kind: "culinary" | "merchant" | "processor" | "operator",
      verified: boolean
    ) {
      const res = await client.query<{ id: string }>(
        `SELECT id FROM organization WHERE name = $1 AND kind = $2`,
        [name, kind]
      );
      if (res.rowCount > 0) {
        return res.rows[0].id;
      }
      const ins = await client.query<{ id: string }>(
        `INSERT INTO organization (name, kind, verified_at, active)
         VALUES ($1, $2, $3, true)
         RETURNING id`,
        [name, kind, verified ? new Date().toISOString() : null]
      );
      return ins.rows[0].id;
    }

    // 3. Helper to upsert membership
    async function upsertMembership(
      orgId: string,
      userId: string,
      role: "owner" | "collector" | "ops"
    ) {
      await client.query(
        `INSERT INTO membership (org_id, user_id, role)
         VALUES ($1, $2, $3)
         ON CONFLICT (org_id, user_id, role) DO NOTHING`,
        [orgId, userId, role]
      );
    }

    // Create Organizations
    const opOrgId = await upsertOrg("Operator JelantahKu Kota Padang", "operator", true);
    const culinaryOrgId = await upsertOrg("RM Lamun Ombak Jaya", "culinary", true);
    const merchantOrgId = await upsertOrg("Toko Sembako Berkah Minang", "merchant", true);
    const processorOrgId = await upsertOrg("PT Sumatra Bioenergi Lestari", "processor", true);

    // Create Culinary Donor
    await client.query(
      `INSERT INTO donor (person_id, culinary_org_id)
       VALUES (NULL, $1)
       ON CONFLICT (culinary_org_id) DO NOTHING`,
      [culinaryOrgId]
    );
    const culinaryDonorRes = await client.query<{ id: string }>(
      `SELECT id FROM donor WHERE culinary_org_id = $1`,
      [culinaryOrgId]
    );
    const culinaryDonorId = culinaryDonorRes.rows[0].id;

    // Create All Dummy Accounts
    const accIds: Record<string, string> = {};
    for (const d of DUMMY_ACCOUNTS) {
      accIds[d.roleKey] = await upsertAccount(d.displayName, d.email, d.password);
    }

    // Setup Memberships (5 peran produk)
    await upsertMembership(opOrgId, accIds.admin, "ops");
    await upsertMembership(opOrgId, accIds.courier, "collector");
    await upsertMembership(culinaryOrgId, accIds.umkm, "owner");
    await upsertMembership(processorOrgId, accIds.facility, "ops");
    // "Toko Sembako Berkah Minang" tetap ada sebagai mitra reward tanpa anggota.

    // 4. Setup Zones, Rate Plans & Slots
    const zonesData = [
      {
        name: "Kec. Padang Barat (Kel. Purus, Rimbo Kaluang, Belakang Tangsi)",
        minL: 2.0,
        cashPerL: 5000,
        pointsPerL: 10,
      },
      {
        name: "Kec. Padang Timur (Kel. Andalas, Sawahan, Jati)",
        minL: 2.0,
        cashPerL: 5000,
        pointsPerL: 10,
      },
      {
        name: "Kec. Kuranji (Kel. Pasar Ambacang, Lubuk Lintah)",
        minL: 3.0,
        cashPerL: 5200,
        pointsPerL: 12,
      },
    ];

    const zoneIds: string[] = [];
    for (const zd of zonesData) {
      let zRes = await client.query<{ id: string }>(
        `SELECT id FROM zone WHERE name = $1`,
        [zd.name]
      );
      let zId: string;
      if (zRes.rowCount === 0) {
        const insZ = await client.query<{ id: string }>(
          `INSERT INTO zone (name, active) VALUES ($1, true) RETURNING id`,
          [zd.name]
        );
        zId = insZ.rows[0].id;
      } else {
        zId = zRes.rows[0].id;
      }
      zoneIds.push(zId);

      // Rate plan
      const rpRes = await client.query(
        `SELECT id FROM rate_plan WHERE zone_id = $1`,
        [zId]
      );
      if (rpRes.rowCount === 0) {
        await client.query(
          `INSERT INTO rate_plan (zone_id, starts_at, cash_per_l, points_per_l, min_l)
           VALUES ($1, '2026-01-01 00:00:00+07', $2, $3, $4)`,
          [zId, zd.cashPerL, zd.pointsPerL, zd.minL]
        );
      }

      // Add collection slots (Today & Tomorrow)
      for (let offset = 0; offset <= 3; offset++) {
        const d = new Date();
        d.setDate(d.getDate() + offset);
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, "0");
        const day = String(d.getDate()).padStart(2, "0");

        const slotMorningStart = `${y}-${m}-${day} 08:30:00+07`;
        const slotMorningEnd = `${y}-${m}-${day} 11:30:00+07`;
        const slotAfternoonStart = `${y}-${m}-${day} 13:30:00+07`;
        const slotAfternoonEnd = `${y}-${m}-${day} 16:30:00+07`;

        await client.query(
          `INSERT INTO collection_slot (zone_id, starts_at, ends_at, capacity)
           VALUES ($1, $2, $3, 6)
           ON CONFLICT (zone_id, starts_at) DO NOTHING`,
          [zId, slotMorningStart, slotMorningEnd]
        );
        await client.query(
          `INSERT INTO collection_slot (zone_id, starts_at, ends_at, capacity)
           VALUES ($1, $2, $3, 4)
           ON CONFLICT (zone_id, starts_at) DO NOTHING`,
          [zId, slotAfternoonStart, slotAfternoonEnd]
        );
      }
    }

    // 5. Merchant Partners & Diverse Voucher Offers
    const merchantPartners = [
      {
        name: "Toko Sembako Berkah Minang",
        existingOrgId: merchantOrgId,
        offers: [
          {
            title: "Voucher Potongan Sembako Rp10.000",
            terms:
              "Berlaku untuk pembelian beras Solok, gula, atau minyak goreng baru minimal Rp35.000 di Toko Sembako Berkah Minang.",
            reimbursement: 8500,
            pricePoints: 80,
            remaining: 45,
          },
          {
            title: "Voucher Belanja Hemat Sembako Rp5.000",
            terms:
              "Potongan langsung Rp5.000 tanpa batas belanja minimal untuk semua sembako curah & kemasan.",
            reimbursement: 4200,
            pricePoints: 40,
            remaining: 60,
          },
          {
            title: "Diskon Minyak Goreng Kemasan 2L Rp7.500",
            terms:
              "Potongan khusus pembelian minyak goreng kelapa sawit kemasan botol/pouch premium 2 Liter.",
            reimbursement: 6500,
            pricePoints: 55,
            remaining: 35,
          },
        ],
      },
      {
        name: "Kedai Kopi Nan Indah & Roastery",
        offers: [
          {
            title: "Voucher Diskon Kopi Susu Aren Rp8.000",
            terms:
              "Berlaku untuk semua varian signature kopi susu aren dingin atau panas di seluruh gerai kedai.",
            reimbursement: 7000,
            pricePoints: 45,
            remaining: 50,
          },
          {
            title: "Paket Ngopi Sore: Kopi V60 + Pisang Keju",
            terms:
              "Potongan Rp15.000 untuk paket manual brew single origin Minang Solok Radjo dan camilan sore.",
            reimbursement: 12000,
            pricePoints: 75,
            remaining: 30,
          },
          {
            title: "Diskon Roast Beans Arabika Minang 200g Rp20.000",
            terms:
              "Potongan Rp20.000 pembelian kemasan biji kopi sangrai Arabika Solok Selatan.",
            reimbursement: 18000,
            pricePoints: 120,
            remaining: 20,
          },
        ],
      },
      {
        name: "Rumah Makan Sederhana Minang",
        offers: [
          {
            title: "Voucher Makan Hemat Spesial Rendang Rp15.000",
            terms:
              "Potongan Rp15.000 untuk paket nasi rendang daging sapi atau ayam pop, minimal transaksi Rp40.000.",
            reimbursement: 13000,
            pricePoints: 85,
            remaining: 40,
          },
          {
            title: "Gratis Puding Kelapa & Es Jeruk Segar",
            terms:
              "Dapat ditukarkan saat santap di tempat (dine-in) dengan minimal pembelian 1 lauk utama.",
            reimbursement: 5000,
            pricePoints: 25,
            remaining: 65,
          },
          {
            title: "Diskon Meja Santap Keluarga Rp30.000",
            terms:
              "Potongan Rp30.000 untuk total tagihan meja makan keluarga minimal Rp120.000 di akhir pekan.",
            reimbursement: 26000,
            pricePoints: 160,
            remaining: 15,
          },
        ],
      },
      {
        name: "Minimarket Muaro Berdikari",
        offers: [
          {
            title: "Voucher Belanja Bumbu & Dapur Rp12.000",
            terms:
              "Berlaku untuk bumbu dapur giling, kecap, saus, rempah-rempah, dan tepung kemasan segar.",
            reimbursement: 10500,
            pricePoints: 70,
            remaining: 50,
          },
          {
            title: "Potongan Telur Ayam 1 Tray (30 Butir) Rp10.000",
            terms:
              "Berlaku untuk pembelian 1 tray telur ayam ras segar kualitas grade A di Minimarket Muaro.",
            reimbursement: 8500,
            pricePoints: 60,
            remaining: 30,
          },
        ],
      },
      {
        name: "Toko Serba Hijau & Sabun Alami",
        offers: [
          {
            title: "Voucher Sabun Cuci Piring Eco-Enzyme Rp7.000",
            terms:
              "Berlaku untuk produk sabun pembersih ramah lingkungan berbahan dasar alami daur ulang.",
            reimbursement: 6000,
            pricePoints: 35,
            remaining: 55,
          },
          {
            title: "Paket Bibit Sayuran & Kompos Organik",
            terms:
              "Dapatkan 3 pack bibit sayuran hidroponik (kangkung, bayam, sawi) + 2kg kompos bioenergi.",
            reimbursement: 8000,
            pricePoints: 50,
            remaining: 40,
          },
        ],
      },
    ];

    const offerIds: string[] = [];
    for (const partner of merchantPartners) {
      let partnerOrgId = partner.existingOrgId;
      if (!partnerOrgId) {
        let pRes = await client.query<{ id: string }>(
          `SELECT id FROM organization WHERE name = $1`,
          [partner.name]
        );
        if (pRes.rowCount === 0) {
          const insP = await client.query<{ id: string }>(
            `INSERT INTO organization (name, kind, verified_at, active)
             VALUES ($1, 'merchant', now(), true)
             RETURNING id`,
            [partner.name]
          );
          partnerOrgId = insP.rows[0].id;
        } else {
          partnerOrgId = pRes.rows[0].id;
        }
      }

      for (const od of partner.offers) {
        let oRes = await client.query<{ id: string }>(
          `SELECT id FROM offer WHERE merchant_id = $1 AND title = $2`,
          [partnerOrgId, od.title]
        );
        if (oRes.rowCount === 0) {
          const insO = await client.query<{ id: string }>(
            `INSERT INTO offer (merchant_id, title, terms, reimbursement, price_points, remaining, active, starts_at, ends_at)
             VALUES ($1, $2, $3, $4, $5, $6, true, '2026-01-01 00:00:00+07', '2027-12-31 23:59:59+07')
             RETURNING id`,
            [
              partnerOrgId,
              od.title,
              od.terms,
              od.reimbursement,
              od.pricePoints,
              od.remaining,
            ]
          );
          offerIds.push(insO.rows[0].id);
        } else {
          offerIds.push(oRes.rows[0].id);
        }
      }
    }

    // 6. Badge Rule
    await client.query(
      `INSERT INTO badge_rule (version, window_days, min_visits, min_l, starts_at)
       VALUES ('PILOT-PADANG-2026.1', 90, 3, 30.000, '2026-01-01')
       ON CONFLICT (version) DO NOTHING`
    );

    // 7. Impact Methods (Water & Carbon)
    await client.query(
      `INSERT INTO impact_method (metric, pathway, version, factor, unit, scope_note, source, valid_from, approved_by)
       VALUES
        ('water', 'all', 'WATER-PADANG-2026.1', 1000.0, 'L_water/L_UCO', 'Estimasi liter air permukaan yang terlindungi dari lapisan film minyak dan fatberg drainase perkotaan.', 'Kajian Literatur Risiko Pembuangan UCO & Fatberg Reference 2026', '2026-01-01', $1),
        ('carbon', 'biodiesel', 'CARBON-FAME-2026.1', 2.45, 'kgCO2e/L_UCO', 'Selisih emisi siklus hidup (LCA) pengolahan UCO menjadi FAME Biodiesel dibandingkan solar fosil.', 'ICAO CORSIA / Kajian LCA Biodiesel UCO 2026', '2026-01-01', $1)
       ON CONFLICT (metric, pathway, version) DO NOTHING`,
      [accIds.admin]
    );

    // 8. Sample Seed Activity:
    // A. Siti (Household) gets a credited deposit so her wallet has real money & points to play with!
    const sitiDonorRes = await client.query<{ id: string }>(
      `SELECT id FROM donor WHERE person_id = $1`,
      [accIds.household]
    );
    const sitiDonorId = sitiDonorRes.rows[0].id;

    const padangBaratSlots = await client.query<{ id: string; zone_id: string }>(
      `SELECT id, zone_id FROM collection_slot WHERE zone_id = $1 ORDER BY starts_at ASC LIMIT 2`,
      [zoneIds[0]]
    );
    const slot1 = padangBaratSlots.rows[0];
    const slot2 = padangBaratSlots.rows[1] || padangBaratSlots.rows[0];

    const rateRes = await client.query<{ id: string; cash_per_l: number; points_per_l: number }>(
      `SELECT id, cash_per_l, points_per_l FROM rate_plan WHERE zone_id = $1 LIMIT 1`,
      [zoneIds[0]]
    );
    const rate1 = rateRes.rows[0];

    // Check if Siti has an existing deposit
    const sitiDepCheck = await client.query(
      `SELECT id FROM deposit WHERE donor_id = $1`,
      [sitiDonorId]
    );
    if (sitiDepCheck.rowCount === 0) {
      const depRes = await client.query<{ id: string }>(
        `INSERT INTO deposit (donor_id, slot_id, rate_id, collector_id, created_by, request_key, address_private, estimated_l, cash_per_l, points_per_l, status)
         VALUES ($1, $2, $3, $4, $5, gen_random_uuid(), 'Jl. Veteran No. 14, Kel. Purus, Kec. Padang Barat (Pagar hitam)', 12.5, $6, $7, 'credited')
         RETURNING id`,
        [
          sitiDonorId,
          slot1.id,
          rate1.id,
          accIds.courier,
          accIds.household,
          rate1.cash_per_l,
          rate1.points_per_l,
        ]
      );
      const depId = depRes.rows[0].id;

      // Inspection
      await client.query(
        `INSERT INTO inspection (deposit_id, offered_l, accepted_l, rejected_l, method, reason, measured_by, approved_by, approved_at)
         VALUES ($1, 12.5, 12.25, 0.25, 'volumetric_graduated_cylinder', 'Sedimen endapan kasar di dasar wadah', $2, $3, now())`,
        [depId, accIds.courier, accIds.household]
      );

      // Wallet Entry: round(12.25 * 5000) = 61250 IDR, floor(12.25 * 10) = 122 Pts
      await client.query(
        `INSERT INTO wallet_entry (donor_id, deposit_id, kind, cash_delta, held_delta, points_delta)
         VALUES ($1, $2, 'earn', 61250, 0, 122)`,
        [sitiDonorId, depId]
      );

      // Siti redeems 1 voucher (80 points cost)
      if (offerIds.length > 0) {
        const vRes = await client.query<{ id: string }>(
          `INSERT INTO voucher (donor_id, offer_id, token_key_version, token_hash, points_cost, reimbursement, request_key, expires_at, status)
           VALUES ($1, $2, 1, 'temp-hash', 80, 8500, gen_random_uuid(), now() + interval '30 days', 'issued')
           RETURNING id`,
          [sitiDonorId, offerIds[0]]
        );
        const vId = vRes.rows[0].id;
        const { tokenHash } = generateVoucherToken(vId, 1);
        await client.query(`UPDATE voucher SET token_hash = $2 WHERE id = $1`, [
          vId,
          tokenHash,
        ]);
        await client.query(
          `INSERT INTO wallet_entry (donor_id, voucher_id, kind, cash_delta, held_delta, points_delta)
           VALUES ($1, $2, 'redeem', 0, 0, -80)`,
          [sitiDonorId, vId]
        );
      }
    }

    // A2. Komunitas demo untuk papan peringkat. Akun tanpa kredensial (tidak bisa login),
    // masing-masing dengan setoran terkredit. Idempoten: dilewati bila donor sudah punya setoran.
    const DEMO_COMMUNITY: { name: string; kind: "household" | "culinary"; liters: number[] }[] = [
      { name: "Rosna Dewi", kind: "household", liters: [8.5, 7.25, 9, 6.5, 8, 7.75, 6, 5.5] },
      { name: "Sate Mak Etek", kind: "culinary", liters: [14, 12.5, 11, 9.5, 8.25] },
      { name: "Yusril Hakim", kind: "household", liters: [6.5, 5.25, 7, 4.75, 5.5] },
      { name: "Lamang Tapai Bundo", kind: "culinary", liters: [9.5, 8, 7.75] },
      { name: "Fitri Handayani", kind: "household", liters: [4.5, 5, 3.75, 4.25] },
      { name: "Bambang Saputra", kind: "household", liters: [3.5, 4.25, 2.75] },
      { name: "Kopi Kawa Daun Uda", kind: "culinary", liters: [5.5, 3.25] },
      { name: "Nurhayati", kind: "household", liters: [2.5, 3] },
      { name: "Rahmat Hidayat", kind: "household", liters: [2.25] },
    ];
    for (const member of DEMO_COMMUNITY) {
      let donorId: string;
      if (member.kind === "household") {
        const subject = `demo:${member.name.toLowerCase().replace(/[^a-z]+/g, "-")}`;
        let accId = (await client.query<{ id: string }>(
          `SELECT id FROM account WHERE auth_subject = $1`, [subject]
        )).rows[0]?.id;
        if (!accId) {
          accId = (await client.query<{ id: string }>(
            `INSERT INTO account (auth_subject, display_name) VALUES ($1, $2) RETURNING id`,
            [subject, member.name]
          )).rows[0].id;
        }
        await client.query(
          `INSERT INTO donor (person_id) VALUES ($1) ON CONFLICT (person_id) DO NOTHING`, [accId]
        );
        donorId = (await client.query<{ id: string }>(
          `SELECT id FROM donor WHERE person_id = $1`, [accId]
        )).rows[0].id;
      } else {
        const orgId = await upsertOrg(member.name, "culinary", true);
        await client.query(
          `INSERT INTO donor (culinary_org_id) VALUES ($1) ON CONFLICT (culinary_org_id) DO NOTHING`, [orgId]
        );
        donorId = (await client.query<{ id: string }>(
          `SELECT id FROM donor WHERE culinary_org_id = $1`, [orgId]
        )).rows[0].id;
      }
      const has = await client.query(`SELECT 1 FROM deposit WHERE donor_id = $1 LIMIT 1`, [donorId]);
      if ((has.rowCount ?? 0) > 0) continue;

      for (const accepted of member.liters) {
        const offered = Number((accepted + 0.25).toFixed(2));
        const dep = await client.query<{ id: string }>(
          `INSERT INTO deposit (donor_id, slot_id, rate_id, collector_id, created_by, request_key, address_private, estimated_l, cash_per_l, points_per_l, status)
           VALUES ($1, $2, $3, $4, $4, gen_random_uuid(), 'Alamat demo komunitas Kota Padang', $5, $6, $7, 'credited')
           RETURNING id`,
          [donorId, slot1.id, rate1.id, accIds.courier, offered, rate1.cash_per_l, rate1.points_per_l]
        );
        await client.query(
          `INSERT INTO inspection (deposit_id, offered_l, accepted_l, rejected_l, method, reason, measured_by, approved_by, approved_at)
           VALUES ($1, $2, $3, 0.25, 'volumetric_graduated_cylinder', 'Endapan di dasar wadah', $4, $5, now())`,
          [dep.rows[0].id, offered, accepted, accIds.courier, accIds.admin]
        );
        await client.query(
          `INSERT INTO wallet_entry (donor_id, deposit_id, kind, cash_delta, held_delta, points_delta)
           VALUES ($1, $2, 'earn', $3, 0, $4)`,
          [donorId, dep.rows[0].id, Math.round(accepted * Number(rate1.cash_per_l)), Math.floor(accepted * Number(rate1.points_per_l))]
        );
      }
    }

    // B. Culinary RM Lamun Ombak has a deposit assigned to Dedi (Collector) so collector has an active task!
    const culDepCheck = await client.query(
      `SELECT id FROM deposit WHERE donor_id = $1`,
      [culinaryDonorId]
    );
    if (culDepCheck.rowCount === 0) {
      await client.query(
        `INSERT INTO deposit (donor_id, slot_id, rate_id, collector_id, created_by, request_key, address_private, estimated_l, cash_per_l, points_per_l, status)
         VALUES ($1, $2, $3, $4, $5, gen_random_uuid(), 'RM Lamun Ombak Jaya, Jl. Khatib Sulaiman No. 99 (Pintu dapur belakang)', 35.0, $6, $7, 'assigned')`,
        [
          culinaryDonorId,
          slot2.id,
          rate1.id,
          accIds.courier,
          accIds.umkm,
          rate1.cash_per_l,
          rate1.points_per_l,
        ]
      );
    }

    // C. Processor has 1 dispatched shipment batch so Ir. Hendra can receive & confirm it!
    const shipCheck = await client.query(
      `SELECT id FROM shipment WHERE processor_id = $1`,
      [processorOrgId]
    );
    if (shipCheck.rowCount === 0) {
      const shipRes = await client.query<{ id: string }>(
        `INSERT INTO shipment (batch_code, processor_id, pathway, status, dispatched_at)
         VALUES ('BATCH-PDG-2026-001', $1, 'biodiesel', 'sent', now() - interval '2 hours')
         RETURNING id`,
        [processorOrgId]
      );
      const shipId = shipRes.rows[0].id;
      // Link Siti's deposit to this batch if exists
      const sitDep = await client.query<{ id: string }>(
        `SELECT id FROM deposit WHERE donor_id = $1 LIMIT 1`,
        [sitiDonorId]
      );
      if (sitDep.rowCount > 0) {
        await client.query(
          `INSERT INTO shipment_item (shipment_id, deposit_id, allocated_l)
           VALUES ($1, $2, 12.25)
           ON CONFLICT DO NOTHING`,
          [shipId, sitDep.rows[0].id]
        );
      }
    }

    return {
      success: true,
      accounts: DUMMY_ACCOUNTS,
    };
  });
}
