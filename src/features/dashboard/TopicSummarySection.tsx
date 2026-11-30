import { ArrowRight } from 'lucide-react';

interface SummaryMetricCardProps {
  title: string;
  value: number | string;
  unit: string;
  dateLabel: string;
  onDetailClick: () => void;
  detailLabel: string;
  statusTone?: 'neutral' | 'warning' | 'danger';
}

function SummaryMetricCard({
  title,
  value,
  unit,
  dateLabel,
  onDetailClick,
  detailLabel,
  statusTone = 'neutral',
}: SummaryMetricCardProps) {
  const valueToneClass =
    statusTone === 'warning'
      ? 'text-amber-700'
      : statusTone === 'danger'
        ? 'text-red-700'
        : 'text-slate-900';

  return (
    <article
      onClick={onDetailClick}
      className="cursor-pointer group rounded-lg border border-slate-200 bg-white p-2.5 sm:p-3.5 flex flex-col justify-between gap-2 hover:border-slate-400 transition-colors"
    >
      <div>
        <div className="flex items-start justify-between gap-1.5">
          <span className="text-[11px] sm:text-xs font-semibold text-slate-800 group-hover:text-slate-950 leading-snug">
            {title}
          </span>
          <span className="hidden sm:inline font-mono text-[10px] text-slate-400 shrink-0 tabular-nums">
            {dateLabel}
          </span>
        </div>

        <div className="mt-1 sm:mt-1.5 flex items-baseline gap-1.5 sm:gap-2">
          <span className={`font-mono text-xl sm:text-2xl font-bold tabular-nums ${valueToneClass}`}>
            {value}
          </span>
          <span className="text-[10px] sm:text-[11px] text-slate-500 truncate">{unit}</span>
        </div>
      </div>

      <div className="border-t border-slate-100 pt-1.5 flex items-center justify-between gap-1 text-[11px]">
        <span className="font-medium text-slate-700 group-hover:text-slate-950">
          {detailLabel}
        </span>
        <ArrowRight
          className="h-3 w-3 text-slate-400 group-hover:translate-x-0.5 transition-transform shrink-0"
          strokeWidth={1.75}
        />
      </div>
    </article>
  );
}

interface TopicSummarySectionProps {
  pendingCount: number;
  todayDispenCount: number;
  isLoading?: boolean;
  isSigapConfigured: boolean;
  activeBencanaCount: number;
  totalBencanaCount: number;
  todayLabel: string;
  onFocusUrgentQueue: () => void;
  onNavigateSection: (section: 'dispensasi' | 'bencana' | 'peta') => void;
}

export default function TopicSummarySection({
  pendingCount,
  todayDispenCount,
  isLoading = false,
  isSigapConfigured,
  activeBencanaCount,
  totalBencanaCount,
  todayLabel,
  onFocusUrgentQueue,
  onNavigateSection,
}: TopicSummarySectionProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-4">
      {/* Blok Kiri: Dispensasi Pegawai */}
      <div className="space-y-1.5">
        <h2 className="font-mono text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          Dispensasi Pegawai
        </h2>
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
          <SummaryMetricCard
            title="Menunggu Keputusan"
            value={isLoading ? '...' : pendingCount}
            unit="pending"
            dateLabel={todayLabel}
            statusTone={pendingCount > 0 ? 'warning' : 'neutral'}
            onDetailClick={onFocusUrgentQueue}
            detailLabel="Keputusan hari ini"
          />
          <SummaryMetricCard
            title="Dispen Hari Ini"
            value={isLoading ? '...' : todayDispenCount}
            unit="terjadwal"
            dateLabel={todayLabel}
            onDetailClick={() => onNavigateSection('dispensasi')}
            detailLabel="Daftar lengkap"
          />
        </div>
      </div>

      {/* Blok Kanan: Kebencanaan & Lapangan (SIGAP) */}
      <div className="space-y-1.5">
        <h2 className="font-mono text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          Kebencanaan &amp; Lapangan (SIGAP)
        </h2>
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
          <SummaryMetricCard
            title="Bencana Aktif"
            value={isSigapConfigured ? activeBencanaCount : 0}
            unit={isSigapConfigured ? 'berjalan' : 'belum aktif'}
            dateLabel={todayLabel}
            statusTone={isSigapConfigured && activeBencanaCount > 0 ? 'danger' : 'neutral'}
            onDetailClick={() => onNavigateSection('bencana')}
            detailLabel="Pantau"
          />
          <SummaryMetricCard
            title="Total Laporan SIGAP"
            value={isSigapConfigured ? totalBencanaCount : 0}
            unit={isSigapConfigured ? 'di peta' : 'tanpa data'}
            dateLabel={todayLabel}
            onDetailClick={() => onNavigateSection('peta')}
            detailLabel="Peta terpadu"
          />
        </div>
      </div>
    </div>
  );
}
