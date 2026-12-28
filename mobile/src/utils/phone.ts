export function normalizeIndonesianPhone(value: string): string {
  const digits = value.replace(/\D/g, '');
  if (digits.startsWith('62')) return `0${digits.slice(2)}`;
  return digits;
}

export function getIndonesianPhoneError(value: string): string | null {
  const raw = value.trim();
  if (!raw) return 'Nomor telepon wajib diisi.';
  if (!/^(08|\+628|628)/.test(raw)) return 'Awalan nomor salah. Gunakan 08 atau +62, contoh 081234567890.';
  const normalized = normalizeIndonesianPhone(raw);
  if (!/^08\d+$/.test(normalized)) return 'Format nomor tidak valid. Gunakan angka saja setelah awalan 08 atau +62.';
  if (normalized.length < 10) return `Nomor terlalu pendek (${normalized.length} digit). Minimal 10 digit.`;
  if (normalized.length > 13) return `Nomor terlalu panjang (${normalized.length} digit). Maksimal 13 digit.`;
  return null;
}

export function isValidIndonesianPhone(value: string): boolean {
  return getIndonesianPhoneError(value) === null;
}
