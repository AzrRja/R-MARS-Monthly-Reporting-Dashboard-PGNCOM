const { PrismaClient } = require('@prisma/client');
const fs = require('fs');
const path = require('path');

function parseCsv(filePath) {
  const content = fs.readFileSync(filePath, 'utf-8');
  const lines = content.split(/\r?\n/).filter(l => l.trim().length > 0);
  if (lines.length < 2) return [];

  const headers = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, ''));
  const rows = [];

  for (let i = 1; i < lines.length; i++) {
    const rawLine = lines[i];
    const vals = [];
    let cur = '';
    let inQ = false;
    for (const ch of rawLine) {
      if (ch === '"') inQ = !inQ;
      else if (ch === ',' && !inQ) {
        vals.push(cur.trim().replace(/^"|"$/g, ''));
        cur = '';
      } else {
        cur += ch;
      }
    }
    vals.push(cur.trim().replace(/^"|"$/g, ''));

    const row = {};
    headers.forEach((h, idx) => {
      row[h] = (vals[idx] ?? '').trim();
    });
    rows.push(row);
  }
  return rows;
}

function normalizeAlias(raw) {
  return raw.replace(/^\s+|\s+$/g, '').replace(/\s+/g, ' ');
}

async function main() {
  const prisma = new PrismaClient();
  const csvPath = path.join(__dirname, '..', 'bahan', '03-master-device', 'Rekapitulasi_Perangkat_Radio_POC.csv');

  console.log('Reading master devices from:', csvPath);
  const rows = parseCsv(csvPath);
  console.log(`Found ${rows.length} devices in CSV.`);

  await prisma.$connect();

  let inserted = 0;
  let updated = 0;

  for (const r of rows) {
    const aliasRaw = r['Alias'];
    const sub = r['Subscribe Number'];
    const sn = r['Serial Number (SN)'];
    const loc = r['Lokasi'];
    const radio = r['Tipe Radio POC'];
    const gsm = r['GSM Number'] && r['GSM Number'] !== '-' ? r['GSM Number'] : null;
    const imei1 = r['IMEI 1'] && r['IMEI 1'] !== '-' ? r['IMEI 1'] : null;
    const imei2 = r['IMEI 2'] && r['IMEI 2'] !== '-' ? r['IMEI 2'] : null;

    if (!aliasRaw || !sn || !sub) {
      console.warn('Skipping invalid row:', r);
      continue;
    }

    const existing = await prisma.device.findFirst({
      where: {
        OR: [{ serialNumber: sn }, { subscribeNumber: sub }],
      },
    });

    const data = {
      aliasRaw,
      aliasNormalized: normalizeAlias(aliasRaw),
      location: loc,
      radioType: radio,
      serialNumber: sn,
      subscribeNumber: sub,
      gsmNumber: gsm,
      imei1,
      imei2,
      condition: 'BAIK',
    };

    if (existing) {
      await prisma.device.update({
        where: { id: existing.id },
        data,
      });
      updated++;
    } else {
      await prisma.device.create({ data });
      inserted++;
    }
  }

  console.log(`Seeding complete. Inserted: ${inserted}, Updated: ${updated}`);
  const total = await prisma.device.count();
  console.log(`Total devices now in DB: ${total}`);

  // Summary by area
  const devices = await prisma.device.findMany();
  const summary = {};
  for (const d of devices) {
    summary[d.location] = (summary[d.location] || 0) + 1;
  }
  console.log('Devices by location:', summary);

  await prisma.$disconnect();
}

main().catch(e => {
  console.error('Seed error:', e);
  process.exit(1);
});
