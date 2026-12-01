/**
 * Tipe data laporan bencana dari tabel public.laporan_bencana (sync SIGAP).
 */

export type SigapBencanaStatus =
  | 'Belum Diverifikasi'
  | 'Terverifikasi'
  | 'Sedang Ditangani'
  | 'Selesai'
  | 'Ditolak'
  | string;

export interface SigapBencanaReport {
  id: string;
  id_sumber: string;
  sumber: string;
  jenis_bencana: string;
  desa: string | null;
  lokasi_detail: string | null;
  /** Label lokasi gabungan untuk tampilan UI dan pencocokan desa di peta */
  lokasi: string;
  latitude: number | null;
  longitude: number | null;
  waktu_kejadian: string;
  status: SigapBencanaStatus;
}
