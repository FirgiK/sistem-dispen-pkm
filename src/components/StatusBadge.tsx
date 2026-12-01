import {
  DISPENSASI_STATUS,
  type DispensasiStatus,
} from '../types/dispensasi';

interface StatusBadgeStyle {
  label: string;
  bg: string;
  text: string;
  dot: string;
}

/**
 * Konfigurasi badge status dispensasi & bencana:
 * Pill monospace kapital dengan warna fungsional saja + selalu menyertakan teks status.
 */
const statusConfig: Record<string, StatusBadgeStyle> = {
  [DISPENSASI_STATUS.MENUNGGU_PERSETUJUAN]: {
    label: 'MENUNGGU',
    bg: 'bg-amber-50 border-amber-300',
    text: 'text-amber-800',
    dot: 'bg-amber-500',
  },
  [DISPENSASI_STATUS.SUDAH_DIBERIKAN]: {
    label: 'DISETUJUI',
    bg: 'bg-emerald-50 border-emerald-300',
    text: 'text-emerald-800',
    dot: 'bg-emerald-600',
  },
  [DISPENSASI_STATUS.DITOLAK]: {
    label: 'DITOLAK',
    bg: 'bg-red-50 border-red-300',
    text: 'text-red-800',
    dot: 'bg-red-600',
  },
  [DISPENSASI_STATUS.DIBATALKAN]: {
    label: 'DIBATALKAN',
    bg: 'bg-slate-100 border-slate-300',
    text: 'text-slate-600',
    dot: 'bg-slate-400',
  },
  'belum diverifikasi': {
    label: 'BELUM DIVERIFIKASI',
    bg: 'bg-amber-50 border-amber-300',
    text: 'text-amber-800',
    dot: 'bg-amber-500',
  },
  reported: {
    label: 'BELUM DIVERIFIKASI',
    bg: 'bg-amber-50 border-amber-300',
    text: 'text-amber-800',
    dot: 'bg-amber-500',
  },
  terverifikasi: {
    label: 'TERVERIFIKASI',
    bg: 'bg-blue-50 border-blue-300',
    text: 'text-blue-800',
    dot: 'bg-blue-600',
  },
  verified: {
    label: 'TERVERIFIKASI',
    bg: 'bg-blue-50 border-blue-300',
    text: 'text-blue-800',
    dot: 'bg-blue-600',
  },
  'sedang ditangani': {
    label: 'SEDANG DITANGANI',
    bg: 'bg-purple-50 border-purple-300',
    text: 'text-purple-800',
    dot: 'bg-purple-600',
  },
  in_progress: {
    label: 'SEDANG DITANGANI',
    bg: 'bg-purple-50 border-purple-300',
    text: 'text-purple-800',
    dot: 'bg-purple-600',
  },
  selesai: {
    label: 'SELESAI',
    bg: 'bg-emerald-50 border-emerald-300',
    text: 'text-emerald-800',
    dot: 'bg-emerald-600',
  },
  resolved: {
    label: 'SELESAI',
    bg: 'bg-emerald-50 border-emerald-300',
    text: 'text-emerald-800',
    dot: 'bg-emerald-600',
  },
};

const FALLBACK_STATUS_STYLE: StatusBadgeStyle = {
  label: 'TIDAK DIKETAHUI',
  bg: 'bg-slate-100 border-slate-300',
  text: 'text-slate-700',
  dot: 'bg-slate-400',
};

function resolveStatusConfig(status: string | null | undefined): StatusBadgeStyle {
  if (!status || typeof status !== 'string') {
    return FALLBACK_STATUS_STYLE;
  }
  const trimmed = status.trim();
  if (!trimmed) {
    return FALLBACK_STATUS_STYLE;
  }
  const normalized = trimmed.toLowerCase().replace(/\s+/g, ' ');
  return (
    statusConfig[trimmed] ??
    statusConfig[normalized] ?? {
      ...FALLBACK_STATUS_STYLE,
      label: trimmed.toUpperCase(),
    }
  );
}

interface StatusBadgeProps {
  status: DispensasiStatus | string | null | undefined;
  className?: string;
}

export default function StatusBadge({ status, className = '' }: StatusBadgeProps) {
  const config = resolveStatusConfig(status);
  const titleText = typeof status === 'string' && status.trim() ? status.trim() : config.label;

  return (
    <span
      title={titleText}
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5
        font-mono text-[11px] font-semibold uppercase tracking-wider ${config.bg} ${config.text} ${className}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${config.dot}`}
        aria-hidden="true"
      />
      {config.label}
    </span>
  );
}
