import { useMemo, useState } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import { StatusBadge } from '../../components';
import type { MergedDispensasiItem } from '../../lib/dispensasi-sync';
import type { DispensasiType } from '../../types/dispensasi';
import { useHolidays } from './useHolidays';

interface DispensasiCalendarProps {
  items: MergedDispensasiItem[];
}

const WEEKDAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'] as const;

const TYPE_STYLE: Record<
  DispensasiType,
  { dotClass: string; badgeClass: string; label: string }
> = {
  'Shift Kerja': {
    dotClass: 'bg-blue-600',
    badgeClass: 'border-blue-200 bg-blue-50 text-blue-700',
    label: 'Shift Kerja',
  },
  'Tugas Lapangan': {
    dotClass: 'bg-emerald-600',
    badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    label: 'Tugas Lapangan',
  },
  'Izin Lainnya': {
    dotClass: 'bg-amber-500',
    badgeClass: 'border-amber-200 bg-amber-50 text-amber-800',
    label: 'Izin Lainnya',
  },
};

function getTypeStyle(type: string) {
  if (type in TYPE_STYLE) {
    return TYPE_STYLE[type as DispensasiType];
  }
  return TYPE_STYLE['Izin Lainnya'];
}

function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function normalizeDateKey(raw: string): string | null {
  if (!raw) return null;
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) {
    return raw.slice(0, 10);
  }
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return null;
  return toDateKey(parsed);
}

function formatFullIndonesianDate(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return dateKey;
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export default function DispensasiCalendar({ items }: DispensasiCalendarProps) {
  const [todayKey] = useState<string>(() => toDateKey(new Date()));

  const [viewDate, setViewDate] = useState<Date>(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayKey);

  const viewYear = viewDate.getFullYear();
  const viewMonth = viewDate.getMonth();

  const { holidaysByDate, isLoading: isHolidayLoading } = useHolidays(viewYear);

  // Petakan setiap tanggal (YYYY-MM-DD) dalam bulan yang tampil ke daftar pengajuan dispen
  const itemsByDate = useMemo(() => {
    const map = new Map<string, MergedDispensasiItem[]>();
    const monthStartKey = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-01`;
    const lastDayOfMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const monthEndKey = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(lastDayOfMonth).padStart(2, '0')}`;

    for (const item of items) {
      const startKey = normalizeDateKey(item.tanggalMulai);
      const endKey = normalizeDateKey(item.tanggalSelesai) || startKey;
      if (!startKey || !endKey) continue;

      const rangeStart = startKey <= endKey ? startKey : endKey;
      const rangeEnd = startKey <= endKey ? endKey : startKey;

      // Lewati jika rentang di luar bulan yang sedang dilihat
      if (rangeEnd < monthStartKey || rangeStart > monthEndKey) continue;

      const clampedStart = rangeStart < monthStartKey ? monthStartKey : rangeStart;
      const clampedEnd = rangeEnd > monthEndKey ? monthEndKey : rangeEnd;

      const startDay = Number(clampedStart.slice(8, 10));
      const endDay = Number(clampedEnd.slice(8, 10));

      for (let day = startDay; day <= endDay; day += 1) {
        const key = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const list = map.get(key) || [];
        list.push(item);
        map.set(key, list);
      }
    }

    return map;
  }, [items, viewYear, viewMonth]);

  const calendarCells = useMemo(() => {
    const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();
    const totalDays = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<{ day: number; dateKey: string; isSunday: boolean } | null> = [];

    for (let i = 0; i < firstWeekday; i += 1) {
      cells.push(null);
    }

    for (let day = 1; day <= totalDays; day += 1) {
      const date = new Date(viewYear, viewMonth, day);
      cells.push({
        day,
        dateKey: toDateKey(date),
        isSunday: date.getDay() === 0,
      });
    }

    return cells;
  }, [viewYear, viewMonth]);

  const monthLabel = viewDate.toLocaleDateString('id-ID', {
    month: 'long',
    year: 'numeric',
  });

  const selectedItems = itemsByDate.get(selectedDateKey) || [];
  const selectedHolidayName = holidaysByDate.get(selectedDateKey);

  function goToPrevMonth() {
    setViewDate((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  }

  function goToNextMonth() {
    setViewDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  }

  function goToToday() {
    const now = new Date();
    setViewDate(new Date(now.getFullYear(), now.getMonth(), 1));
    setSelectedDateKey(toDateKey(now));
  }

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-3.5 sm:p-4 space-y-3">
      {/* Header Kalender */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-slate-200 pb-2.5">
        <div className="flex items-center gap-2">
          <CalendarIcon className="h-4 w-4 text-slate-700 shrink-0" strokeWidth={1.75} />
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Kalender Dispensasi &amp; Hari Libur
            </h2>
            <p className="text-[11px] text-slate-500">
              Klik tanggal untuk melihat daftar pegawai yang dispen.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 self-start sm:self-auto">
          {isHolidayLoading && (
            <Loader2
              className="h-3.5 w-3.5 animate-spin text-slate-400 mr-1"
              aria-label="Memuat hari libur"
            />
          )}
          <button
            type="button"
            onClick={goToToday}
            className="cursor-pointer rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
          >
            Hari Ini
          </button>
          <button
            type="button"
            onClick={goToPrevMonth}
            aria-label="Bulan sebelumnya"
            className="cursor-pointer rounded border border-slate-300 bg-white p-1 text-slate-700 hover:bg-slate-50"
          >
            <ChevronLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>
          <span className="min-w-[115px] text-center text-xs font-semibold text-slate-900 capitalize">
            {monthLabel}
          </span>
          <button
            type="button"
            onClick={goToNextMonth}
            aria-label="Bulan berikutnya"
            className="cursor-pointer rounded border border-slate-300 bg-white p-1 text-slate-700 hover:bg-slate-50"
          >
            <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>
        </div>
      </div>

      {/* Desktop 1 Baris Rasio 7:3 (8:4 pada 12-kolom) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Kiri: Grid Kalender + Legenda */}
        <div className="lg:col-span-8 space-y-2.5">
          <div>
            <div className="grid grid-cols-7 gap-1 mb-1">
              {WEEKDAYS.map((dayName, idx) => (
                <div
                  key={dayName}
                  className={`py-0.5 text-center text-[10px] font-semibold uppercase tracking-wider ${
                    idx === 0 ? 'text-red-600' : 'text-slate-500'
                  }`}
                >
                  {dayName}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {calendarCells.map((cell, idx) => {
                if (!cell) {
                  return <div key={`empty-${idx}`} className="h-9 sm:h-10 rounded bg-slate-50/40" />;
                }

                const dayItems = itemsByDate.get(cell.dateKey) || [];
                const holidayName = holidaysByDate.get(cell.dateKey);
                const isRedDate = cell.isSunday || Boolean(holidayName);
                const isSelected = cell.dateKey === selectedDateKey;
                const isToday = cell.dateKey === todayKey;

                const uniqueTypes = Array.from(
                  new Set(dayItems.map((item) => item.jenisDispensasi)),
                );

                return (
                  <button
                    key={cell.dateKey}
                    type="button"
                    onClick={() => setSelectedDateKey(cell.dateKey)}
                    title={holidayName || undefined}
                    className={`cursor-pointer relative flex flex-col items-center justify-between rounded border p-1 h-9 sm:h-10 transition-colors ${
                      isSelected
                        ? 'border-slate-900 bg-slate-100 ring-1 ring-slate-900'
                        : isToday
                          ? 'border-slate-400 bg-white hover:bg-slate-50'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <span
                      className={`text-[11px] font-mono tabular-nums leading-none ${
                        isRedDate
                          ? 'font-bold text-red-600'
                          : isSelected || isToday
                            ? 'font-bold text-slate-900'
                            : 'font-medium text-slate-700'
                      }`}
                    >
                      {cell.day}
                    </span>

                    <div className="flex items-center justify-center gap-0.5 min-h-[6px]">
                      {uniqueTypes.map((type) => (
                        <span
                          key={type}
                          className={`h-1.5 w-1.5 rounded-full ${getTypeStyle(type).dotClass}`}
                          aria-label={type}
                        />
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Legenda Ringkas */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-slate-100 pt-2 text-[11px] text-slate-600">
            {(Object.keys(TYPE_STYLE) as DispensasiType[]).map((type) => (
              <span key={type} className="inline-flex items-center gap-1">
                <span className={`h-2 w-2 rounded-full ${TYPE_STYLE[type].dotClass}`} />
                <span>{TYPE_STYLE[type].label}</span>
              </span>
            ))}
            <span className="inline-flex items-center gap-1">
              <span className="font-mono font-bold text-red-600">17</span>
              <span>Libur / Minggu</span>
            </span>
          </div>
        </div>

        {/* Kanan: List Pegawai Dispen pada Tanggal Terpilih */}
        <div className="lg:col-span-4 rounded-md border border-slate-200 bg-slate-50/70 p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold text-slate-900 leading-snug">
              {formatFullIndonesianDate(selectedDateKey)}
            </h3>
            <span className="text-[11px] font-mono text-slate-500 shrink-0">
              {selectedItems.length}
            </span>
          </div>

          {selectedHolidayName && (
            <div className="rounded border border-red-200 bg-red-50 px-2 py-1 text-[11px] font-medium text-red-700">
              Libur: {selectedHolidayName}
            </div>
          )}

          {selectedItems.length === 0 ? (
            <p className="text-xs text-slate-500 py-2">
              Tidak ada pengajuan dispensasi pada tanggal ini.
            </p>
          ) : (
            <div className="max-h-[260px] overflow-y-auto divide-y divide-slate-200 rounded border border-slate-200 bg-white">
              {selectedItems.map((item) => {
                const typeMeta = getTypeStyle(item.jenisDispensasi);
                const subDetail =
                  item.subJenisShift || item.keteranganIzinLainnya || null;

                return (
                  <div key={item.id || item.localId} className="p-2 space-y-1 text-xs">
                    <div className="flex items-start justify-between gap-1.5">
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 truncate">
                          {item.namaPengaju}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {item.jobBagian}
                          {subDetail ? ` · ${subDetail}` : ''}
                        </p>
                      </div>
                      <StatusBadge status={item.status} className="shrink-0" />
                    </div>
                    <div>
                      <span
                        className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-medium ${typeMeta.badgeClass}`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${typeMeta.dotClass}`} />
                        {typeMeta.label}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
