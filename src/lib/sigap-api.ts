import type { SigapBencanaReport } from '../types/bencana';

const sigapApiUrl = import.meta.env.VITE_SIGAP_API_URL;
const SIGAP_TIMEOUT_MS = 10000;

function isValidSigapUrl(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') return true;
    // Izinkan http hanya untuk localhost saat pengembangan
    return (
      import.meta.env.DEV &&
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    );
  } catch {
    return false;
  }
}

/**
 * Status konfigurasi endpoint API SIGAP.
 * True hanya jika VITE_SIGAP_API_URL diatur dengan URL HTTPS valid di .env.
 */
export const isSigapConfigured = isValidSigapUrl(sigapApiUrl);

export interface SigapFetchResult {
  data: SigapBencanaReport[];
  isConfigured: boolean;
  error: string | null;
}

function isValidSigapReport(item: unknown): item is SigapBencanaReport {
  if (!item || typeof item !== 'object') return false;
  const record = item as Record<string, unknown>;
  return (
    (typeof record.id === 'string' || typeof record.id === 'number') &&
    typeof record.jenis_bencana === 'string' &&
    typeof record.lokasi === 'string'
  );
}

/**
 * Mengambil laporan bencana resmi dari API SIGAP dengan timeout.
 * Jika VITE_SIGAP_API_URL belum dikonfigurasi, mengembalikan array kosong (0 data).
 */
export async function fetchSigapBencanaReports(): Promise<SigapFetchResult> {
  if (!isSigapConfigured || !isValidSigapUrl(sigapApiUrl)) {
    return {
      data: [],
      isConfigured: false,
      error: null,
    };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), SIGAP_TIMEOUT_MS);

  try {
    const response = await fetch(sigapApiUrl.trim(), {
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error('Server API SIGAP mengembalikan respons tidak valid.');
    }

    const json = await response.json();
    const rawList: unknown[] = Array.isArray(json)
      ? json
      : Array.isArray(json?.data)
      ? json.data
      : [];

    const reports = rawList.filter(isValidSigapReport);

    return {
      data: reports,
      isConfigured: true,
      error: null,
    };
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === 'AbortError';
    return {
      data: [],
      isConfigured: true,
      error: isTimeout
        ? 'Koneksi ke server API SIGAP melebihi batas waktu.'
        : 'Gagal menghubungi server API SIGAP.',
    };
  } finally {
    clearTimeout(timeoutId);
  }
}
