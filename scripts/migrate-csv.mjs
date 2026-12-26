import fs from 'fs';
import path from 'path';
import readline from 'readline';
import pg from 'pg';
import bcrypt from 'bcryptjs';

const { Pool } = pg;

function dekripLegacy(s) {
  if (!s || s.length < 2) return '';
  const chars = Array.from(s, (c) => c.charCodeAt(0));
  const out = new Array(chars.length);
  for (let i = chars.length - 1; i >= 1; i--) {
    const a1 = chars[i];
    const a2 = chars[i - 1];
    let angka = a1 >= a2 ? a1 - a2 : a1 + 95 - a2;
    while (angka < 32) angka += 95;
    out[i] = angka;
  }
  return out.slice(1).map((c) => String.fromCharCode(c)).join('');
}

function parseCsvLine(line) {
  const result = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        result.push(cur);
        cur = '';
      } else {
        cur += ch;
      }
    }
  }
  result.push(cur);
  return result;
}

const num = (v) => {
  if (!v) return 0;
  const n = Number(String(v).replace(/,/g, '.'));
  return Number.isFinite(n) ? n : 0;
};
const dt = (v) => (v && /^\d{4}-\d{2}-\d{2}/.test(v) ? v : null);
const dOnly = (v) => (v && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : null);

async function importTable(pool, csvDir, csvName, pgTable, pgCols, mapFn, batchSize = 500) {
  const filePath = path.join(csvDir, csvName);
  if (!fs.existsSync(filePath)) {
    console.log(`SKIP ${csvName} (file tidak ditemukan)`);
    return;
  }
  const rl = readline.createInterface({ input: fs.createReadStream(filePath, 'utf8'), crlfDelay: Infinity });
  let header = null;
  let batch = [];
  let total = 0;

  const flush = async () => {
    if (batch.length === 0) return;
    const placeholders = batch
      .map((_, rIdx) => `(${pgCols.map((_, cIdx) => `$${rIdx * pgCols.length + cIdx + 1}`).join(',')})`)
      .join(',');
    const values = batch.flat();
    await pool.query(`INSERT INTO ${pgTable} (${pgCols.join(',')}) VALUES ${placeholders}`, values);
    total += batch.length;
    batch = [];
  };

  for await (const line of rl) {
    if (!line.trim()) continue;
    const fields = parseCsvLine(line);
    if (!header) {
      header = fields.map((h) => h.toLowerCase());
      continue;
    }
    const obj = {};
    header.forEach((h, i) => { obj[h] = fields[i] ?? ''; });
    const row = mapFn(obj);
    if (row) batch.push(row);
    if (batch.length >= batchSize) await flush();
  }
  await flush();
  console.log(`IMPORTED ${pgTable} <- ${csvName}: ${total} baris`);
}

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  const csvDir = process.argv[2] || path.join(process.env.TEMP || '/tmp', 'sanmart_csv');
  if (!databaseUrl) {
    console.error('Error: DATABASE_URL belum diset.');
    process.exit(1);
  }

  const pool = new Pool({ connectionString: databaseUrl, ssl: { rejectUnauthorized: false } });
  const schemaPath = path.join(process.cwd(), 'db', 'schema.sql');
  console.log('Menerapkan skema db/schema.sql ...');
  await pool.query(fs.readFileSync(schemaPath, 'utf8'));

  // Import users dari YYY.csv
  const yyyPath = path.join(csvDir, 'YYY.csv');
  if (fs.existsSync(yyyPath)) {
    const lines = fs.readFileSync(yyyPath, 'utf8').split(/\r?\n/).filter(Boolean);
    const header = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
    let importedUsers = 0;
    for (let i = 1; i < lines.length; i++) {
      const f = parseCsvLine(lines[i]);
      const obj = {};
      header.forEach((h, idx) => { obj[h] = f[idx] ?? ''; });
      const username = (obj.p || '').trim();
      const rawEnc = obj.s || '';
      const role = (obj.a || 'KASIR').trim().toUpperCase();
      if (!username) continue;
      const plain = dekripLegacy(rawEnc) || 'sanmart123';
      const hash = await bcrypt.hash(plain, 10);
      await pool.query(
        `INSERT INTO users (username, password_hash, role) VALUES ($1,$2,$3) ON CONFLICT (username) DO NOTHING`,
        [username, hash, role]
      );
      importedUsers++;
    }
    console.log(`IMPORTED users <- YYY.csv: ${importedUsers} akun`);
  }

  await importTable(pool, csvDir, 'Tb_Jenis_Barang.csv', 'jenis_barang', ['kd_jenis_barang', 'keterangan'], (o) => [o.kd_jenis_barang, o.keterangan]);
  await importTable(pool, csvDir, 'Tb_Pemasok.csv', 'pemasok', ['pemasok_id', 'nama_perusahaan', 'nama_sales', 'alamat', 'telp1', 'telp2', 'telp3', 'tgl_aktif', 'status', 'hutang'], (o) => [o.pemasok_id, o.nama_perusahaan, o.nama_sales, o.alamat, o.telp1, o.telp2, o.telp3, o.tgl_aktif, o.status, num(o.hutang)]);
  await importTable(pool, csvDir, 'supplier.csv', 'supplier_legacy', ['kodes', 'nama', 'alamat', 'kota', 'telp', 'telpon2', 'cp', 'hutang', 'bayar'], (o) => [o.kodes, o.nama, o.alamat, o.kota, o.telp, o.telpon2, o.cp, num(o.hutang), num(o.bayar)]);
  await importTable(pool, csvDir, 'Tb_Barang_Jasa.csv', 'barang_jasa', ['item_id', 'barcode', 'nama_item', 'satuan', 'jenis', 'jumlah', 'jumlah_di_gudang', 'minimum_jumlah', 'harga_beli', 'harga_jual', 'harga_jual_minimal', 'produsen', 'lokasi', 'hbavg', 'bs', 'jumlah2', 'harga2'], (o) => [o.item_id, o.barcode, o.nama_item, o.satuan, o.jenis, num(o.jumlah), num(o.jumlah_di_gudang), num(o.minimum_jumlah), num(o.harga_beli), num(o.harga_jual), num(o.harga_jual_minimal), o.produsen, o.lokasi, num(o.hbavg), num(o.bs), num(o.jumlah2), num(o.harga2)]);
  await importTable(pool, csvDir, 'tb_PO_Utama.csv', 'po_utama', ['pembelian_id', 'pemasok_id', 'tgl_pembelian', 'total_harga', 'flag'], (o) => [o.pembelian_id, o.pemasok_id, dOnly(o.tgl_pembelian), num(o.total_harga), o.flag || 'N']);
  await importTable(pool, csvDir, 'Tb_PO_detail.csv', 'po_detail', ['pembelian_id', 'item_id', 'pemasok_id', 'tgl_pembelian', 'jumlah', 'harga_jual', 'harga_beli', 'disc', 'total_harga', 'flag', 'harga_jual_minimal', 'hbavg'], (o) => [o.pembelian_id, o.item_id, o.pemasok_id, dOnly(o.tgl_pembelian), num(o.jumlah), num(o.harga_jual), num(o.harga_beli), num(o.disc), num(o.total_harga), o.flag || 'N', num(o.harga_jual_minimal), num(o.hbavg)]);
  await importTable(pool, csvDir, 'Tb_Pembelian_Utama.csv', 'pembelian_utama', ['pembelian_id', 'nomor_faktur', 'tgl_jatuh_tempo_faktur', 'pemasok_id', 'tgl_pembelian', 'total_rupiah', 'bayar', 'sisa', 'status_pembayaran'], (o) => [o.pembelian_id, o.nomor_faktur, dOnly(o.tgl_jatuh_tempo_faktur), o.pemasok_id, dOnly(o.tgl_pembelian), num(o.total_rupiah), num(o.bayar), num(o.sisa), o.status_pembayaran || 'BELUM']);
  await importTable(pool, csvDir, 'Tb_Pembelian_Detail.csv', 'pembelian_detail', ['pembelian_id', 'item_id', 'pemasok_id', 'tgl_pembelian', 'jumlah', 'harga_jual', 'harga_beli', 'disc', 'total_harga', 'harga_jual_minimal', 'hbavg'], (o) => [o.pembelian_id, o.item_id, o.pemasok_id, dOnly(o.tgl_pembelian), num(o.jumlah), num(o.harga_jual), num(o.harga_beli), num(o.disc), num(o.total_harga), num(o.harga_jual_minimal), num(o.hbavg)]);
  await importTable(pool, csvDir, 'Tb_Retur_Pembelian.csv', 'retur_pembelian', ['nomor_faktur', 'tanggal', 'produsen', 'total_retur'], (o) => [o.nomor_faktur, o.tanggal, o.produsen, num(o.total_retur)]);
  await importTable(pool, csvDir, 'Tb_Retur_Pembelian_Detail.csv', 'retur_pembelian_detail', ['nomor_faktur', 'tanggal', 'produsen', 'item_id', 'harga_beli', 'harga_jual', 'total_retur'], (o) => [o.nomor_faktur, o.tanggal, o.produsen, o.item_id, num(o.harga_beli), num(o.harga_jual), num(o.total_retur)]);
  await importTable(pool, csvDir, 'Tb_Kiriman_Utama.csv', 'kiriman_utama', ['kiriman_id', 'tgl_kirim', 'total_rupiah', 'kirim_dari', 'kirim_ke'], (o) => [o.kiriman_id, o.tgl_kirim, num(o.total_rupiah), o.kirim_dari, o.kirim_ke]);
  await importTable(pool, csvDir, 'Tb_Kiriman_Detail.csv', 'kiriman_detail', ['kiriman_id', 'item_id', 'tgl_kirim', 'jumlah', 'harga_beli', 'harga_jual', 'total_harga'], (o) => [o.kiriman_id, o.item_id, o.tgl_kirim, num(o.jumlah), num(o.harga_beli), num(o.harga_jual), num(o.total_harga)]);
  await importTable(pool, csvDir, 'tb_Koreksi_History.csv', 'koreksi_history', ['item_id', 'barcode', 'nama_item', 'harga_beli', 'jumlah', 'jumlah_gudang', 'koreksi', 'koreksi_gudang', 'tanggal', 'disetujui', 'koreksi_oleh'], (o) => [o.item_id, o.barcode, o.nama_item, num(o.harga_beli), num(o.jumlah), num(o.jumlah_gudang), num(o.koreksi), num(o.koreksi_gudang), dt(o.tanggal), o.disetujui, o.koreksi_oleh]);
  await importTable(pool, csvDir, 'MutasiHistory.csv', 'mutasi_history', ['item_id', 'barcode', 'nama_item', 'satuan', 'jumlah', 'tanggal', 'jam', 'diserahkan', 'diterima', 'jenis'], (o) => [o.item_id, o.barcode, o.nama_item, o.satuan, num(o.jumlah), dt(o.tanggal), o.jam, o.diserahkan, o.diterima, o.jenis]);
  await importTable(pool, csvDir, 'Tb_Catatan_Retur.csv', 'catatan_retur', ['transaksi_id', 'diretur_oleh', 'tanggal_retur', 'waktu_retur'], (o) => [o.transaksi_id, o.diretur_oleh, o.tanggal_retur, o.waktu_retur]);
  await importTable(pool, csvDir, 'BS.csv', 'barang_bs', ['kodeb', 'kodesupp', 'namab', 'bsjum', 'hrgbeli', 'hrgjual', 'grup', 'lokasi'], (o) => [o.kodeb, o.kodesupp, o.namab, num(o.bsjum), num(o.hrgbeli), num(o.hrgjual), o.group, o.lokasi]);
  await importTable(pool, csvDir, 'Tb_Transaksi_Utama.csv', 'transaksi_utama', ['transaksi_id', 'nomor_polisi', 'employee_id', 'tgl_transaksi', 'total_rupiah', 'bayar', 'sisa', 'metode_bayar', 'status', 'nomor_kartu', 'exp_date', 'laba', 'keterangan', 'waktu'], (o) => [o.transaksi_id, o.nomor_polisi, o.employee_id, o.tgl_transaksi, num(o.total_rupiah), num(o.bayar), num(o.sisa), o.metode_bayar || 'Tunai', Math.trunc(num(o.status || 1)), o.nomor_kartu, o.exp_date, o.laba, o.keterangan, o.waktu], 400);
  await importTable(pool, csvDir, 'Tb_Transaksi_Detail.csv', 'transaksi_detail', ['transaksi_id', 'item_id', 'nama_item', 'tgl_transaksi', 'jumlah', 'harga_beli', 'harga_jual', 'total', 'disc', 'total_harga', 'kasir', 'nomor_polisi', 'waktu'], (o) => [o.transaksi_id, o.item_id, o.nama_item, dOnly(o.tgl_transaksi), num(o.jumlah), num(o.harga_beli), num(o.harga_jual), num(o.total), num(o.disc), num(o.total_harga), o.kasir, o.nomor_polisi, o.waktu], 400);

  await pool.end();
  console.log('SELESAI migrasi seluruh data Inventory.mdb ke Neon PostgreSQL!');
}

main().catch((err) => {
  console.error('MIGRATION FAILED:', err);
  process.exit(1);
});
