export type User = {
  id_pengguna: string;
  username: string;
  email?: string | null;
  nama_lengkap: string;
  role: 'ADMIN' | 'SPG' | 'KASIR';
  is_aktif: boolean;
};

export type Product = {
  id_produk: string;
  sku: string;
  nama_produk: string;
  kategori: string;
  warna: string;
  ukuran: string;
  harga_jual: number;
  stok: number;
  is_aktif: boolean;
  gambar_url?: string | null;
};

export type Customer = {
  id_pelanggan: string;
  nama_pelanggan: string;
  no_telepon: string | null;
  alamat: string | null;
};

export type DraftLine = {
  id_detail_sementara: string;
  id_produk: string;
  qty: number;
  harga_satuan_draft: number;
  harga_jual: number;
  stok: number;
  sku: string;
  nama_produk: string;
  warna: string;
  ukuran: string;
};

export type Draft = {
  id_pesanan_sementara: string;
  id_pelanggan: string | null;
  nama_pelanggan?: string | null;
  catatan: string | null;
  status: string;
  detail: DraftLine[];
  /** Jumlah baris produk pada daftar draft; endpoint daftar tidak memuat detail penuh. */
  jumlah_produk?: number;
  total_draft: number;
  dibuat_pada: string;
  alasan_batal?: string | null;
};

export type ApiEnvelope<T> = {
  success: true;
  data: T;
};
