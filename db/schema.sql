-- =============================================================================
-- Sanmart Swalayan - Skema PostgreSQL (Neon.tech)
-- Hasil migrasi dari MS Access (D:\db\Inventory.mdb) & Delphi 7
-- =============================================================================

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  username VARCHAR(50) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role VARCHAR(30) NOT NULL DEFAULT 'KASIR',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS jenis_barang (
  nomor SERIAL PRIMARY KEY,
  kd_jenis_barang VARCHAR(50),
  keterangan VARCHAR(100)
);
CREATE INDEX IF NOT EXISTS idx_jenis_kd ON jenis_barang (kd_jenis_barang);

CREATE TABLE IF NOT EXISTS pemasok (
  nomor SERIAL PRIMARY KEY,
  pemasok_id VARCHAR(20),
  nama_perusahaan VARCHAR(150),
  nama_sales VARCHAR(100),
  alamat VARCHAR(200),
  telp1 VARCHAR(30),
  telp2 VARCHAR(30),
  telp3 VARCHAR(30),
  tgl_aktif VARCHAR(30),
  status VARCHAR(20),
  hutang NUMERIC(15,2) NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_pemasok_id ON pemasok (pemasok_id);

CREATE TABLE IF NOT EXISTS supplier_legacy (
  id SERIAL PRIMARY KEY,
  kodes VARCHAR(20),
  nama VARCHAR(100),
  alamat VARCHAR(150),
  kota VARCHAR(100),
  telp VARCHAR(40),
  telpon2 VARCHAR(40),
  cp VARCHAR(100),
  hutang NUMERIC(15,2) NOT NULL DEFAULT 0,
  bayar NUMERIC(15,2) NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS pelanggan (
  nomor SERIAL PRIMARY KEY,
  pelanggan_id VARCHAR(20),
  nomor_polisi VARCHAR(20),
  nama_pelanggan VARCHAR(150),
  alamat VARCHAR(200),
  telp1 VARCHAR(30),
  jenis_mobil VARCHAR(50),
  tahun VARCHAR(10),
  tgl_lahir VARCHAR(20),
  status VARCHAR(20),
  batas_piutang NUMERIC(15,2) NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS barang_jasa (
  nomor SERIAL PRIMARY KEY,
  item_id VARCHAR(20),
  barcode VARCHAR(30),
  nama_item VARCHAR(120),
  satuan VARCHAR(30),
  jenis VARCHAR(60),
  jumlah NUMERIC(15,2) NOT NULL DEFAULT 0,
  jumlah_di_gudang NUMERIC(15,2) NOT NULL DEFAULT 0,
  minimum_jumlah NUMERIC(15,2) NOT NULL DEFAULT 0,
  harga_beli NUMERIC(15,2) NOT NULL DEFAULT 0,
  harga_jual NUMERIC(15,2) NOT NULL DEFAULT 0,
  harga_jual_minimal NUMERIC(15,2) NOT NULL DEFAULT 0,
  produsen VARCHAR(60),
  lokasi VARCHAR(30),
  hbavg NUMERIC(15,2) NOT NULL DEFAULT 0,
  bs NUMERIC(15,2) NOT NULL DEFAULT 0,
  jumlah2 NUMERIC(15,2) NOT NULL DEFAULT 0,
  harga2 NUMERIC(15,2) NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_barang_item_id ON barang_jasa (item_id);
CREATE INDEX IF NOT EXISTS idx_barang_barcode ON barang_jasa (barcode);
CREATE INDEX IF NOT EXISTS idx_barang_nama ON barang_jasa (nama_item);
CREATE INDEX IF NOT EXISTS idx_barang_produsen ON barang_jasa (produsen);

CREATE TABLE IF NOT EXISTS po_utama (
  nomor SERIAL PRIMARY KEY,
  pembelian_id VARCHAR(30),
  pemasok_id VARCHAR(20),
  tgl_pembelian DATE,
  total_harga NUMERIC(15,2) NOT NULL DEFAULT 0,
  flag VARCHAR(5) NOT NULL DEFAULT 'N'
);
CREATE INDEX IF NOT EXISTS idx_po_utama_pid ON po_utama (pembelian_id);

CREATE TABLE IF NOT EXISTS po_detail (
  nomor SERIAL PRIMARY KEY,
  pembelian_id VARCHAR(30),
  item_id VARCHAR(20),
  pemasok_id VARCHAR(20),
  tgl_pembelian DATE,
  jumlah NUMERIC(15,2) NOT NULL DEFAULT 0,
  harga_jual NUMERIC(15,2) NOT NULL DEFAULT 0,
  harga_beli NUMERIC(15,2) NOT NULL DEFAULT 0,
  disc NUMERIC(15,2) NOT NULL DEFAULT 0,
  total_harga NUMERIC(15,2) NOT NULL DEFAULT 0,
  flag VARCHAR(5) NOT NULL DEFAULT 'N',
  harga_jual_minimal NUMERIC(15,2) NOT NULL DEFAULT 0,
  hbavg NUMERIC(15,2) NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_po_detail_pid ON po_detail (pembelian_id);

CREATE TABLE IF NOT EXISTS pembelian_utama (
  nomor SERIAL PRIMARY KEY,
  pembelian_id VARCHAR(30),
  nomor_faktur VARCHAR(60),
  tgl_jatuh_tempo_faktur DATE,
  pemasok_id VARCHAR(20),
  tgl_pembelian DATE,
  total_rupiah NUMERIC(15,2) NOT NULL DEFAULT 0,
  bayar NUMERIC(15,2) NOT NULL DEFAULT 0,
  sisa NUMERIC(15,2) NOT NULL DEFAULT 0,
  status_pembayaran VARCHAR(20) NOT NULL DEFAULT 'BELUM'
);
CREATE INDEX IF NOT EXISTS idx_pembelian_utama_tgl ON pembelian_utama (tgl_pembelian);
CREATE INDEX IF NOT EXISTS idx_pembelian_utama_pid ON pembelian_utama (pembelian_id);

CREATE TABLE IF NOT EXISTS pembelian_detail (
  nomor SERIAL PRIMARY KEY,
  pembelian_id VARCHAR(30),
  item_id VARCHAR(20),
  pemasok_id VARCHAR(20),
  tgl_pembelian DATE,
  jumlah NUMERIC(15,2) NOT NULL DEFAULT 0,
  harga_jual NUMERIC(15,2) NOT NULL DEFAULT 0,
  harga_beli NUMERIC(15,2) NOT NULL DEFAULT 0,
  disc NUMERIC(15,2) NOT NULL DEFAULT 0,
  total_harga NUMERIC(15,2) NOT NULL DEFAULT 0,
  harga_jual_minimal NUMERIC(15,2) NOT NULL DEFAULT 0,
  hbavg NUMERIC(15,2) NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_pembelian_detail_pid ON pembelian_detail (pembelian_id);
CREATE INDEX IF NOT EXISTS idx_pembelian_detail_tgl ON pembelian_detail (tgl_pembelian);

CREATE TABLE IF NOT EXISTS retur_pembelian (
  nomor SERIAL PRIMARY KEY,
  nomor_faktur VARCHAR(40),
  tanggal VARCHAR(30),
  produsen VARCHAR(60),
  total_retur NUMERIC(15,2) NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS retur_pembelian_detail (
  nomor SERIAL PRIMARY KEY,
  nomor_faktur VARCHAR(40),
  tanggal VARCHAR(30),
  produsen VARCHAR(60),
  item_id VARCHAR(20),
  harga_beli NUMERIC(15,2) NOT NULL DEFAULT 0,
  harga_jual NUMERIC(15,2) NOT NULL DEFAULT 0,
  total_retur NUMERIC(15,2) NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS kiriman_utama (
  nomor SERIAL PRIMARY KEY,
  kiriman_id VARCHAR(30),
  tgl_kirim VARCHAR(30),
  total_rupiah NUMERIC(15,2) NOT NULL DEFAULT 0,
  kirim_dari VARCHAR(60),
  kirim_ke VARCHAR(60)
);

CREATE TABLE IF NOT EXISTS kiriman_detail (
  nomor SERIAL PRIMARY KEY,
  kiriman_id VARCHAR(30),
  item_id VARCHAR(20),
  tgl_kirim VARCHAR(30),
  jumlah NUMERIC(15,2) NOT NULL DEFAULT 0,
  harga_beli NUMERIC(15,2) NOT NULL DEFAULT 0,
  harga_jual NUMERIC(15,2) NOT NULL DEFAULT 0,
  total_harga NUMERIC(15,2) NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS koreksi_history (
  nomor SERIAL PRIMARY KEY,
  item_id VARCHAR(20),
  barcode VARCHAR(30),
  nama_item VARCHAR(120),
  harga_beli NUMERIC(15,2) NOT NULL DEFAULT 0,
  jumlah NUMERIC(15,2) NOT NULL DEFAULT 0,
  jumlah_gudang NUMERIC(15,2) NOT NULL DEFAULT 0,
  koreksi NUMERIC(15,2) NOT NULL DEFAULT 0,
  koreksi_gudang NUMERIC(15,2) NOT NULL DEFAULT 0,
  tanggal TIMESTAMPTZ,
  disetujui VARCHAR(60),
  koreksi_oleh VARCHAR(60)
);

CREATE TABLE IF NOT EXISTS mutasi_history (
  nomor SERIAL PRIMARY KEY,
  item_id VARCHAR(20),
  barcode VARCHAR(30),
  nama_item VARCHAR(120),
  satuan VARCHAR(30),
  jumlah NUMERIC(15,2) NOT NULL DEFAULT 0,
  tanggal TIMESTAMPTZ,
  jam VARCHAR(30),
  diserahkan VARCHAR(60),
  diterima VARCHAR(60),
  jenis VARCHAR(10)
);

CREATE TABLE IF NOT EXISTS stock_opname_history (
  nomor SERIAL PRIMARY KEY,
  item_id VARCHAR(20),
  barcode VARCHAR(30),
  nama_item VARCHAR(120),
  jumlah_asal NUMERIC(15,2) NOT NULL DEFAULT 0,
  jumlah NUMERIC(15,2) NOT NULL DEFAULT 0,
  variance NUMERIC(15,2) NOT NULL DEFAULT 0,
  lokasi VARCHAR(20) NOT NULL DEFAULT 'ETALASE',
  tanggal TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  petugas VARCHAR(60)
);

CREATE TABLE IF NOT EXISTS catatan_retur (
  nomor SERIAL PRIMARY KEY,
  transaksi_id VARCHAR(30),
  diretur_oleh VARCHAR(40),
  tanggal_retur VARCHAR(30),
  waktu_retur VARCHAR(30)
);

CREATE TABLE IF NOT EXISTS barang_bs (
  id SERIAL PRIMARY KEY,
  kodeb VARCHAR(30),
  kodesupp VARCHAR(20),
  namab VARCHAR(100),
  bsjum NUMERIC(15,2) NOT NULL DEFAULT 0,
  hrgbeli NUMERIC(15,2) NOT NULL DEFAULT 0,
  hrgjual NUMERIC(15,2) NOT NULL DEFAULT 0,
  grup VARCHAR(30),
  lokasi VARCHAR(30)
);

CREATE TABLE IF NOT EXISTS transaksi_utama (
  nomor SERIAL PRIMARY KEY,
  transaksi_id VARCHAR(30),
  nomor_polisi VARCHAR(20),
  employee_id VARCHAR(30),
  tgl_transaksi VARCHAR(30),
  total_rupiah NUMERIC(15,2) NOT NULL DEFAULT 0,
  bayar NUMERIC(15,2) NOT NULL DEFAULT 0,
  sisa NUMERIC(15,2) NOT NULL DEFAULT 0,
  metode_bayar VARCHAR(30) NOT NULL DEFAULT 'Tunai',
  status INTEGER NOT NULL DEFAULT 1,
  nomor_kartu VARCHAR(40),
  exp_date VARCHAR(20),
  laba VARCHAR(30),
  keterangan VARCHAR(100),
  waktu VARCHAR(30)
);
CREATE INDEX IF NOT EXISTS idx_trx_utama_tid ON transaksi_utama (transaksi_id);
CREATE INDEX IF NOT EXISTS idx_trx_utama_tgl ON transaksi_utama (tgl_transaksi);
CREATE INDEX IF NOT EXISTS idx_trx_utama_emp ON transaksi_utama (employee_id);

CREATE TABLE IF NOT EXISTS transaksi_detail (
  nomor SERIAL PRIMARY KEY,
  transaksi_id VARCHAR(30),
  item_id VARCHAR(20),
  nama_item VARCHAR(120),
  tgl_transaksi DATE,
  jumlah NUMERIC(15,2) NOT NULL DEFAULT 0,
  harga_beli NUMERIC(15,2) NOT NULL DEFAULT 0,
  harga_jual NUMERIC(15,2) NOT NULL DEFAULT 0,
  total NUMERIC(15,2) NOT NULL DEFAULT 0,
  disc NUMERIC(15,2) NOT NULL DEFAULT 0,
  total_harga NUMERIC(15,2) NOT NULL DEFAULT 0,
  kasir VARCHAR(30),
  nomor_polisi VARCHAR(20),
  waktu VARCHAR(30)
);
CREATE INDEX IF NOT EXISTS idx_trx_detail_tid ON transaksi_detail (transaksi_id);
CREATE INDEX IF NOT EXISTS idx_trx_detail_tgl ON transaksi_detail (tgl_transaksi);
CREATE INDEX IF NOT EXISTS idx_trx_detail_item ON transaksi_detail (item_id);
CREATE INDEX IF NOT EXISTS idx_trx_detail_kasir ON transaksi_detail (kasir);
