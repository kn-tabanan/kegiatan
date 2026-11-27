export interface Kegiatan {
  id: string;
  user_id: string;
  tanggal: string; // YYYY-MM-DD
  nama: string;
  kategori: string | null;
  lokasi: string | null;
  keterangan: string | null;
  links: string[];
  created_at: string;
  updated_at: string;
}

export interface KegiatanInput {
  tanggal: string;
  nama: string;
  kategori: string | null;
  lokasi: string | null;
  keterangan: string | null;
  links: string[];
}

export type ToastVariant = 'success' | 'error' | 'info';

export interface ToastMessage {
  id: string;
  message: string;
  variant: ToastVariant;
}

export type TriwulanNumber = 1 | 2 | 3 | 4;

export interface TriwulanDefinition {
  id: TriwulanNumber;
  roman: 'I' | 'II' | 'III' | 'IV';
  label: string;
  period: string;
}

export const TRIWULAN_LIST: readonly TriwulanDefinition[] = [
  { id: 1, roman: 'I', label: 'Triwulan I', period: 'Jan–Mar' },
  { id: 2, roman: 'II', label: 'Triwulan II', period: 'Apr–Jun' },
  { id: 3, roman: 'III', label: 'Triwulan III', period: 'Jul–Sep' },
  { id: 4, roman: 'IV', label: 'Triwulan IV', period: 'Okt–Des' },
] as const;

export const PRESET_KATEGORI_LIST = [
  'Jaksa Menyapa',
  'Jaksa Masuk Sekolah',
  'Penerangan Hukum',
  'Penyuluhan Hukum',
  'Kampanye Anti Korupsi',
  'Apel',
  'Inspeksi',
] as const;

export const DEFAULT_KATEGORI_SUGGESTIONS = [
  ...PRESET_KATEGORI_LIST,
  'Lainnya',
] as const;
