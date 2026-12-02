import { normalizeBencanaStatus } from '../config/bencana';
import { isSupabaseConfigured, supabase } from './supabase';
import type { SigapBencanaReport } from '../types/bencana';

interface LaporanBencanaRow {
  jenis_bencana: string | null;
  desa: string | null;
  lokasi_detail: string | null;
  latitude: number | string | null;
  longitude: number | string | null;
  status: string | null;
  waktu_kejadian: string | null;
  sumber: string | null;
  id_sumber: string | null;
}

export interface LaporanBencanaFetchResult {
  data: SigapBencanaReport[];
  error: string | null;
}

function toFiniteNumber(value: number | string | null | undefined): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function formatLokasi(desa: string | null, lokasiDetail: string | null): string {
  const parts: string[] = [];
  if (desa && desa.trim()) {
    parts.push(`Desa ${desa.trim()}`);
  }
  if (lokasiDetail && lokasiDetail.trim()) {
    parts.push(lokasiDetail.trim());
  }
  return parts.join(' — ') || 'Cipatujah';
}

function mapLaporanBencanaRow(row: LaporanBencanaRow, index: number): SigapBencanaReport {
  const sumber = row.sumber?.trim() || 'SIGAP';
  const idSumber = row.id_sumber?.trim() || String(index + 1);
  return {
    id: `${sumber}-${idSumber}`,
    id_sumber: idSumber,
    sumber,
    jenis_bencana: row.jenis_bencana?.trim() || 'Laporan Bencana',
    desa: row.desa ?? null,
    lokasi_detail: row.lokasi_detail ?? null,
    lokasi: formatLokasi(row.desa, row.lokasi_detail),
    latitude: toFiniteNumber(row.latitude),
    longitude: toFiniteNumber(row.longitude),
    waktu_kejadian: row.waktu_kejadian ?? '',
    status: normalizeBencanaStatus(row.status),
  };
}

/**
 * Mengambil laporan bencana dari tabel public.laporan_bencana di Supabase,
 * diurutkan berdasarkan waktu_kejadian terbaru.
 */
export async function fetchLaporanBencana(): Promise<LaporanBencanaFetchResult> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      data: [],
      error: 'Konfigurasi Supabase belum tersedia.',
    };
  }

  const { data, error } = await supabase
    .from('laporan_bencana')
    .select(
      'jenis_bencana, desa, lokasi_detail, latitude, longitude, status, waktu_kejadian, sumber, id_sumber',
    )
    .order('waktu_kejadian', { ascending: false });

  if (error) {
    return {
      data: [],
      error: error.message || 'Gagal mengambil data laporan bencana dari Supabase.',
    };
  }

  const rows = (data as LaporanBencanaRow[] | null) ?? [];
  return {
    data: rows.map(mapLaporanBencanaRow),
    error: null,
  };
}
