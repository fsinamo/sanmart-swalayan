export function formatRupiah(value: number | string | null | undefined): string {
  const num = Number(value ?? 0);
  return 'Rp ' + num.toLocaleString('id-ID', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
}

export function formatNumber(value: number | string | null | undefined): string {
  const num = Number(value ?? 0);
  return num.toLocaleString('id-ID');
}

export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function terbilang(n: number): string {
  const angka = Math.floor(Math.abs(n));
  const satuan = [
    '',
    'satu',
    'dua',
    'tiga',
    'empat',
    'lima',
    'enam',
    'tujuh',
    'delapan',
    'sembilan',
    'sepuluh',
    'sebelas',
  ];
  if (angka < 12) return satuan[angka];
  if (angka < 20) return `${terbilang(angka - 10)} belas`;
  if (angka < 100) return `${terbilang(Math.floor(angka / 10))} puluh ${terbilang(angka % 10)}`.trim();
  if (angka < 200) return `seratus ${terbilang(angka - 100)}`.trim();
  if (angka < 1000) return `${terbilang(Math.floor(angka / 100))} ratus ${terbilang(angka % 100)}`.trim();
  if (angka < 2000) return `seribu ${terbilang(angka - 1000)}`.trim();
  if (angka < 1_000_000) return `${terbilang(Math.floor(angka / 1000))} ribu ${terbilang(angka % 1000)}`.trim();
  if (angka < 1_000_000_000) return `${terbilang(Math.floor(angka / 1_000_000))} juta ${terbilang(angka % 1_000_000)}`.trim();
  return `${terbilang(Math.floor(angka / 1_000_000_000))} milyar ${terbilang(angka % 1_000_000_000)}`.trim();
}
