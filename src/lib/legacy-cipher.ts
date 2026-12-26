/**
 * Implementasi algoritma Enkrip/Dekrip dari unit Delphi 7 endekrip.pas.
 * Digunakan hanya saat migrasi awal password tabel YYY ke bcrypt.
 */
export function dekripLegacy(s: string): string {
  if (!s || s.length < 2) return '';
  const chars = Array.from(s, (c) => c.charCodeAt(0));
  const out = new Array<number>(chars.length);
  for (let i = chars.length - 1; i >= 1; i--) {
    const a1 = chars[i];
    const a2 = chars[i - 1];
    let angka = a1 >= a2 ? a1 - a2 : a1 + 95 - a2;
    while (angka < 32) angka += 95;
    out[i] = angka;
  }
  return out
    .slice(1)
    .map((code) => String.fromCharCode(code))
    .join('');
}
