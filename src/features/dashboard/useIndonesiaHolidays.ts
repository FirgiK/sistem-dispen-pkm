import { useEffect, useState } from 'react';

const CACHE_PREFIX = 'pkm_id_holidays_v1_';
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 hari

interface CachedHolidayEntry {
  fetchedAt: number;
  holidays: Record<string, string>;
}

/**
 * Mengambil daftar hari libur nasional Indonesia per tahun dari API publik
 * dengan cache localStorage + fallback JSON GitHub agar tetap berjalan saat offline.
 */
export function useIndonesiaHolidays(year: number) {
  const [fetchedByYear, setFetchedByYear] = useState<
    Record<number, Map<string, string>>
  >({});
  const [loadingYear, setLoadingYear] = useState<number | null>(null);

  const cachedFresh = readCachedHolidays(year, true);
  const holidaysByDate =
    fetchedByYear[year] ??
    (cachedFresh.size > 0 ? cachedFresh : readCachedHolidays(year, false));

  useEffect(() => {
    if (readCachedHolidays(year, true).size > 0) {
      return;
    }

    const controller = new AbortController();
    let isCancelled = false;

    async function loadHolidays() {
      setLoadingYear(year);
      try {
        const fetched = await fetchYearHolidays(year, controller.signal);
        if (isCancelled) return;
        if (fetched.size > 0) {
          writeCachedHolidays(year, fetched);
          setFetchedByYear((prev) => ({ ...prev, [year]: fetched }));
        }
      } catch {
        // Tetap gunakan cache lama (jika ada) saat offline
      } finally {
        if (!isCancelled) setLoadingYear((cur) => (cur === year ? null : cur));
      }
    }

    loadHolidays();

    return () => {
      isCancelled = true;
      controller.abort();
    };
  }, [year]);

  return { holidaysByDate, isLoading: loadingYear === year };
}

function readCachedHolidays(year: number, checkTtl = false): Map<string, string> {
  try {
    const raw = localStorage.getItem(`${CACHE_PREFIX}${year}`);
    if (!raw) return new Map();
    const parsed = JSON.parse(raw) as CachedHolidayEntry;
    if (!parsed?.holidays) return new Map();
    if (checkTtl && Date.now() - parsed.fetchedAt > CACHE_TTL_MS) {
      return new Map();
    }
    return new Map(Object.entries(parsed.holidays));
  } catch {
    return new Map();
  }
}

function writeCachedHolidays(year: number, holidays: Map<string, string>): void {
  try {
    const payload: CachedHolidayEntry = {
      fetchedAt: Date.now(),
      holidays: Object.fromEntries(holidays.entries()),
    };
    localStorage.setItem(`${CACHE_PREFIX}${year}`, JSON.stringify(payload));
  } catch {
    // Abaikan jika storage penuh / diblokir browser
  }
}

async function fetchYearHolidays(
  year: number,
  signal: AbortSignal,
): Promise<Map<string, string>> {
  // 1. Primary: API Hari Libur (SKB 3 Menteri)
  try {
    const res = await fetch(`https://api-hari-libur.vercel.app/api?year=${year}`, {
      signal,
    });
    if (res.ok) {
      const json = (await res.json()) as {
        data?: Array<{ date?: string; description?: string; holiday_date?: string; holiday_name?: string }>;
      };
      const rows = Array.isArray(json) ? json : json.data;
      if (Array.isArray(rows) && rows.length > 0) {
        const map = new Map<string, string>();
        for (const row of rows) {
          const date = row.date || row.holiday_date;
          const desc = row.description || row.holiday_name;
          if (date && desc && date.startsWith(`${year}-`)) {
            map.set(date.slice(0, 10), desc);
          }
        }
        if (map.size > 0) return map;
      }
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err;
  }

  // 2. Fallback: Raw JSON GitHub APIHariLibur_V2
  const fallbackRes = await fetch(
    'https://raw.githubusercontent.com/guangrei/APIHariLibur_V2/main/calendar.min.json',
    { signal },
  );
  if (!fallbackRes.ok) return new Map();

  const rawMap = (await fallbackRes.json()) as Record<
    string,
    { summary?: string[]; holiday?: boolean }
  >;
  const map = new Map<string, string>();
  const prefix = `${year}-`;
  for (const [dateKey, info] of Object.entries(rawMap)) {
    if (dateKey.startsWith(prefix) && info?.holiday && Array.isArray(info.summary) && info.summary.length > 0) {
      map.set(dateKey, info.summary.join(', '));
    }
  }
  return map;
}
