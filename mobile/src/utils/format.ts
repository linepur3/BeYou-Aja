export const formatMoney = (value: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value);

export const draftStatusLabels: Record<string, string> = {
  DRAFT: 'Draft',
  MENUNGGU_KASIR: 'Menunggu kasir',
  DIPROSES_KASIR: 'Diproses kasir',
  DIKONVERSI: 'Selesai',
  DIBATALKAN: 'Dibatalkan',
};
