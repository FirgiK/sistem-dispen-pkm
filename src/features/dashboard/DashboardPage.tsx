import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Download,
  ExternalLink,
  LayoutDashboard,
  Loader2,
  LogOut,
  Map as MapIcon,
  Menu,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import {
  Button,
  Dialog,
  Footer,
  PuskesmasLogo,
  StatusBadge,
} from '../../components';
import { DISPENSASI_TYPES } from '../../config/dispensasi';
import { SIGAP_PORTAL_URL } from '../../config/bencana';
import type { MergedDispensasiItem } from '../../lib/dispensasi-sync';
import { getLampiranSignedUrl } from '../../lib/storage-upload';
import { DISPENSASI_STATUS } from '../../types/dispensasi';
import { BencanaCardList, useSigapBencanaList } from '../bencana';
import { RejectModal, useDispensasiList } from '../dispensasi';
import type { VerifiedDashboardAuth } from './DashboardAuthGate';
import DispensasiCalendar from './DispensasiCalendar';
import TopicSummarySection from './TopicSummarySection';
import TrendSection from './TrendSection';

const CipatujahMapView = lazy(() => import('../peta/CipatujahMapView'));

type SideMenuSection = 'dashboard' | 'dispensasi' | 'bencana' | 'tren' | 'peta';
type SidebarGroup = 'utama' | 'layanan' | 'laporan';

const VALID_NAV_SECTIONS: ReadonlySet<SideMenuSection> = new Set([
  'dashboard',
  'dispensasi',
  'bencana',
  'tren',
  'peta',
]);
const ACTIVE_NAV_STORAGE_KEY = 'dashboard_active_nav';

function getInitialActiveNav(canReadPeta: boolean): SideMenuSection {
  try {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = params.get('menu') as SideMenuSection | null;
    if (fromUrl && VALID_NAV_SECTIONS.has(fromUrl)) {
      if (fromUrl === 'peta' && !canReadPeta) return 'dashboard';
      return fromUrl;
    }
    const fromStorage = window.localStorage.getItem(ACTIVE_NAV_STORAGE_KEY) as SideMenuSection | null;
    if (fromStorage && VALID_NAV_SECTIONS.has(fromStorage)) {
      if (fromStorage === 'peta' && !canReadPeta) return 'dashboard';
      return fromStorage;
    }
  } catch {
    // Abaikan jika storage/URL tidak tersedia
  }
  return 'dashboard';
}

function persistActiveNav(section: SideMenuSection) {
  try {
    window.localStorage.setItem(ACTIVE_NAV_STORAGE_KEY, section);
    const url = new URL(window.location.href);
    url.searchParams.set('menu', section);
    window.history.replaceState(window.history.state, '', url.toString());
  } catch {
    // Abaikan jika storage/history tidak tersedia
  }
}

const PAGE_SIZE = 10;

function formatDate(dateStr: string): string {
  if (!dateStr) return '-';
  try {
    return new Date(dateStr).toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return dateStr;
  }
}

function formatDateTime(dateStr: string): string {
  if (!dateStr) return '-';
  try {
    return (
      new Date(dateStr).toLocaleString('id-ID', {
        timeZone: 'Asia/Jakarta',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }) + ' WIB'
    );
  } catch {
    return dateStr;
  }
}

function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function escapeCsvCell(value: string | undefined | null): string {
  const raw = value ?? '';
  if (/[",\n\r]/.test(raw)) {
    return `"${raw.replace(/"/g, '""')}"`;
  }
  return raw;
}

function exportDispensasiToCsv(rows: MergedDispensasiItem[], monthFilter: string): void {
  const headers = [
    'Nama Pengaju',
    'Bagian / Job',
    'Jenis Dispensasi',
    'Sub-Jenis / Keterangan',
    'Tanggal Mulai',
    'Tanggal Selesai',
    'Alasan',
    'Status',
    'Alasan Penolakan',
    'Diajukan Pada',
  ];

  const csvLines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((item) => {
      const subDetail = item.subJenisShift || item.keteranganIzinLainnya || '';
      return [
        item.namaPengaju,
        item.jobBagian,
        item.jenisDispensasi,
        subDetail,
        item.tanggalMulai,
        item.tanggalSelesai,
        item.alasan,
        item.status,
        item.alasanPenolakan || '',
        item.createdAt,
      ]
        .map(escapeCsvCell)
        .join(',');
    }),
  ];

  const blob = new Blob([`\uFEFF${csvLines.join('\r\n')}`], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const suffix = monthFilter ? monthFilter : toLocalDateKey(new Date());
  link.href = url;
  link.download = `rekap-dispensasi-${suffix}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function resolveRoleMeta(
  roles: string[],
  allowDevBypass: boolean,
): { label: string; shortLabel?: string; badgeClass: string } {
  if (allowDevBypass) {
    return {
      label: 'Mode Dev',
      badgeClass: 'border-amber-200 bg-amber-50 text-amber-800',
    };
  }
  const normalized = roles.map((r) => r.toLowerCase());
  if (normalized.some((r) => r === 'admin_it' || r === 'admin')) {
    return {
      label: 'Admin IT',
      badgeClass: 'border-indigo-200 bg-indigo-50 text-indigo-700',
    };
  }
  if (normalized.some((r) => r === 'kapus' || r === 'kepala' || r === 'kepala_puskesmas')) {
    return {
      label: 'Kepala Puskesmas',
      shortLabel: 'Kepala',
      badgeClass: 'border-blue-200 bg-blue-50 text-blue-700',
    };
  }
  const firstRole = roles[0];
  if (!firstRole) {
    return {
      label: 'Pengguna',
      badgeClass: 'border-slate-200 bg-slate-100 text-slate-700',
    };
  }
  const formatted = firstRole
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
  return {
    label: formatted,
    badgeClass: 'border-slate-200 bg-slate-100 text-slate-700',
  };
}

interface DashboardPageProps {
  auth: VerifiedDashboardAuth;
}

export default function DashboardPage({ auth }: DashboardPageProps) {
  const {
    isAuthEnabled,
    allowDevBypass,
    user,
    profile,
    roles,
    hasPermission,
    signOut,
  } = auth;

  const canReadDispensasi = allowDevBypass || (isAuthEnabled && hasPermission('dispensasi:read'));
  const canDecideDispensasi = allowDevBypass || (isAuthEnabled && hasPermission('dispensasi:decide'));
  const canReadPeta = allowDevBypass || (isAuthEnabled && hasPermission('peta:read'));

  const [activeNav, setActiveNav] = useState<SideMenuSection>(() =>
    getInitialActiveNav(canReadPeta),
  );
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [visibleDispensasiCount, setVisibleDispensasiCount] = useState(PAGE_SIZE);
  const [expandedBencanaId, setExpandedBencanaId] = useState<string | null>(null);

  const {
    items,
    isLoading,
    isSyncing,
    isArchiveLoaded,
    error,
    isOnline,
    isConfigured,
    pendingDraftsCount,
    lastSyncTime,
    refresh,
    loadFullArchive,
    triggerSync,
    giveDecision,
    removeDispensasi,
  } = useDispensasiList(canReadDispensasi);

  const {
    items: sigapReports,
  } = useSigapBencanaList(true);

  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterJenis, setFilterJenis] = useState<string>('all');
  const [filterMonth, setFilterMonth] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isFilterOpen, setIsFilterOpen] = useState<boolean>(false);
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState<boolean>(false);
  const moreMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isMoreMenuOpen) return;
    function handleClickOutside(event: MouseEvent) {
      if (moreMenuRef.current && !moreMenuRef.current.contains(event.target as Node)) {
        setIsMoreMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isMoreMenuOpen]);

  const [rejectingItem, setRejectingItem] = useState<MergedDispensasiItem | null>(null);
  const [approvingItem, setApprovingItem] = useState<MergedDispensasiItem | null>(null);
  const [isApproving, setIsApproving] = useState(false);
  const [deletingItem, setDeletingItem] = useState<MergedDispensasiItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [lampiranErrorId, setLampiranErrorId] = useState<string | null>(null);

  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  function toggleExpand(id: string) {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  function handleSelectNav(section: SideMenuSection) {
    setActiveNav(section);
    persistActiveNav(section);
    setIsMobileMenuOpen(false);
  }

  function handleFocusUrgentQueue() {
    if (!canReadDispensasi) {
      handleSelectNav('dispensasi');
      return;
    }
    setActiveNav('dashboard');
    persistActiveNav('dashboard');
    setIsMobileMenuOpen(false);
    window.requestAnimationFrame(() => {
      const el = document.getElementById('perlu-keputusan-hari-ini');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  }

  // Semua pengajuan berstatus MENUNGGU
  const allPendingItems = useMemo(() => {
    return items
      .filter((item) => item.status === DISPENSASI_STATUS.MENUNGGU_PERSETUJUAN)
      .sort((a, b) => {
        const timeA = new Date(a.tanggalMulai).getTime() || 0;
        const timeB = new Date(b.tanggalMulai).getTime() || 0;
        return timeA - timeB;
      });
  }, [items]);

  // Antrean Mendesak "Perlu Keputusan Hari Ini": hanya yang tanggalMulai <= besok (hari ini, besok, atau terlewat)
  const urgentPendingQueue = useMemo(() => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowKey = toLocalDateKey(tomorrow);

    return allPendingItems.filter((item) => {
      const startKey = item.tanggalMulai ? item.tanggalMulai.slice(0, 10) : '';
      return startKey !== '' && startKey <= tomorrowKey;
    });
  }, [allPendingItems]);

  const todayDispenCount = useMemo(() => {
    const todayKey = toLocalDateKey(new Date());
    return items.filter((item) => {
      if (
        item.status === DISPENSASI_STATUS.DITOLAK ||
        item.status === DISPENSASI_STATUS.DIBATALKAN
      ) {
        return false;
      }
      const start = item.tanggalMulai ? item.tanggalMulai.slice(0, 10) : '';
      const end = item.tanggalSelesai ? item.tanggalSelesai.slice(0, 10) : start;
      return start !== '' && start <= todayKey && todayKey <= end;
    }).length;
  }, [items]);

  const givenCount = useMemo(
    () => items.filter((i) => i.status === DISPENSASI_STATUS.SUDAH_DIBERIKAN).length,
    [items]
  );
  const rejectedCount = useMemo(
    () => items.filter((i) => i.status === DISPENSASI_STATUS.DITOLAK).length,
    [items]
  );
  const cancelledCount = useMemo(
    () => items.filter((i) => i.status === DISPENSASI_STATUS.DIBATALKAN).length,
    [items]
  );

  const activeBencanaReports = useMemo(() => {
    return sigapReports.filter((r) => r.status !== 'Selesai' && r.status !== 'Ditolak');
  }, [sigapReports]);

  const activeBencanaCount = activeBencanaReports.length;

  const monthOptions = useMemo(() => {
    const keys = new Set<string>();
    for (const item of items) {
      if (item.tanggalMulai && /^\d{4}-\d{2}/.test(item.tanggalMulai)) {
        keys.add(item.tanggalMulai.slice(0, 7));
      }
    }
    const sorted = Array.from(keys).sort((a, b) => b.localeCompare(a));
    return [
      { value: 'all', label: 'Semua Bulan' },
      ...sorted.map((ym) => {
        const [y, m] = ym.split('-').map(Number);
        const label = new Date(y, m - 1, 1).toLocaleDateString('id-ID', {
          month: 'long',
          year: 'numeric',
        });
        return { value: ym, label };
      }),
    ];
  }, [items]);

  const filteredAndSortedItems = useMemo(() => {
    const needle = searchQuery.trim().toLowerCase();
    const filtered = items.filter((item) => {
      if (filterStatus !== 'all' && item.status !== filterStatus) return false;
      if (filterJenis !== 'all' && item.jenisDispensasi !== filterJenis) return false;
      if (filterMonth !== 'all' && item.tanggalMulai?.slice(0, 7) !== filterMonth) return false;
      if (needle) {
        const haystack = `${item.namaPengaju} ${item.jobBagian} ${item.alasan}`.toLowerCase();
        if (!haystack.includes(needle)) return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (
        a.status === DISPENSASI_STATUS.MENUNGGU_PERSETUJUAN &&
        b.status !== DISPENSASI_STATUS.MENUNGGU_PERSETUJUAN
      ) {
        return -1;
      }
      if (
        a.status !== DISPENSASI_STATUS.MENUNGGU_PERSETUJUAN &&
        b.status === DISPENSASI_STATUS.MENUNGGU_PERSETUJUAN
      ) {
        return 1;
      }
      const timeA = new Date(a.tanggalMulai).getTime() || 0;
      const timeB = new Date(b.tanggalMulai).getTime() || 0;
      return timeA - timeB;
    });
  }, [items, filterStatus, filterJenis, filterMonth, searchQuery]);

  const paginatedItems = useMemo(
    () => filteredAndSortedItems.slice(0, visibleDispensasiCount),
    [filteredAndSortedItems, visibleDispensasiCount]
  );

  async function handleConfirmApprove() {
    if (!approvingItem) return;
    setIsApproving(true);
    try {
      await giveDecision(approvingItem, DISPENSASI_STATUS.SUDAH_DIBERIKAN);
      setApprovingItem(null);
    } finally {
      setIsApproving(false);
    }
  }

  async function handleConfirmReject(reason: string) {
    if (!rejectingItem) return;
    await giveDecision(rejectingItem, DISPENSASI_STATUS.DITOLAK, reason);
  }

  async function handleConfirmDelete() {
    if (!deletingItem) return;
    setIsDeleting(true);
    try {
      await removeDispensasi(deletingItem);
      setDeletingItem(null);
    } finally {
      setIsDeleting(false);
    }
  }

  const todayFormatted = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const allNavItems: {
    id: SideMenuSection;
    group: SidebarGroup;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: number;
    visible: boolean;
  }[] = [
    { id: 'dashboard', group: 'utama', label: 'Ringkasan', icon: LayoutDashboard, visible: true },
    {
      id: 'dispensasi',
      group: 'layanan',
      label: 'Dispensasi',
      icon: ClipboardCheck,
      badge: allPendingItems.length > 0 ? allPendingItems.length : undefined,
      visible: canReadDispensasi,
    },
    {
      id: 'bencana',
      group: 'layanan',
      label: 'Bencana (SIGAP)',
      icon: AlertTriangle,
      badge: activeBencanaCount > 0 ? activeBencanaCount : undefined,
      visible: true,
    },
    { id: 'tren', group: 'laporan', label: 'Laporan Tren', icon: BarChart3, visible: true },
    { id: 'peta', group: 'laporan', label: 'Peta Terpadu', icon: MapIcon, visible: canReadPeta },
  ];

  const navItems = allNavItems.filter((item) => item.visible);
  const sidebarGroups: { id: SidebarGroup; label: string }[] = [
    { id: 'utama', label: 'Utama' },
    { id: 'layanan', label: 'Layanan Terintegrasi' },
    { id: 'laporan', label: 'Laporan' },
  ];

  const statusChips = [
    { value: 'all', label: 'Semua', count: items.length },
    { value: DISPENSASI_STATUS.MENUNGGU_PERSETUJUAN, label: 'Menunggu', count: allPendingItems.length },
    { value: DISPENSASI_STATUS.SUDAH_DIBERIKAN, label: 'Disetujui', count: givenCount },
    { value: DISPENSASI_STATUS.DITOLAK, label: 'Ditolak', count: rejectedCount },
    { value: DISPENSASI_STATUS.DIBATALKAN, label: 'Dibatalkan', count: cancelledCount },
  ];

  const jenisOptions = [
    { value: 'all', label: 'Semua Jenis Dispensasi' },
    ...DISPENSASI_TYPES.map((d) => ({ value: d.type, label: d.label })),
  ];

  function renderExpandedDetail(item: MergedDispensasiItem) {
    return (
      <div className="border-t border-slate-200 bg-slate-50/70 p-4 space-y-3 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="rounded border border-slate-200 bg-white p-2.5">
            <span className="text-slate-500 block">Periode Dispensasi</span>
            <span className="font-mono font-semibold text-slate-900 mt-0.5 block tabular-nums">
              {formatDate(item.tanggalMulai)} s/d {formatDate(item.tanggalSelesai)}
            </span>
          </div>
          <div className="rounded border border-slate-200 bg-white p-2.5">
            <span className="text-slate-500 block">Sub-Jenis / Keterangan</span>
            <span className="font-medium text-slate-900 mt-0.5 block">
              {item.subJenisShift || item.keteranganIzinLainnya || '-'}
            </span>
          </div>
        </div>

        <div className="rounded border border-slate-200 bg-white p-2.5">
          <span className="text-slate-500 block mb-1">Alasan Pengajuan</span>
          <p className="whitespace-pre-wrap text-slate-800 leading-relaxed">
            {item.alasan}
          </p>
        </div>

        <div className="rounded border border-slate-200 bg-white p-2.5">
          <span className="text-slate-500 block mb-1">Bukti / Lampiran</span>
          {item.lampiranUrl ? (
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={async () => {
                  setLampiranErrorId(null);
                  const url = await getLampiranSignedUrl(item.lampiranUrl!);
                  if (url) {
                    window.open(url, '_blank', 'noopener,noreferrer');
                  } else {
                    setLampiranErrorId(item.id);
                  }
                }}
                className="cursor-pointer inline-flex items-center gap-1.5 rounded border border-slate-300 bg-slate-50 px-2.5 py-1 font-medium text-slate-800 hover:bg-slate-100"
              >
                <span>Lihat Berkas Lampiran</span>
                <ExternalLink className="h-3 w-3" strokeWidth={1.75} />
              </button>
              {lampiranErrorId === item.id && (
                <p className="text-[11px] text-red-700">
                  Lampiran tidak dapat dibuka atau tautan tidak valid.
                </p>
              )}
            </div>
          ) : (
            <span className="text-slate-400">Tidak ada lampiran bukti</span>
          )}
        </div>

        {item.status === DISPENSASI_STATUS.DITOLAK && item.alasanPenolakan && (
          <div className="rounded border border-red-200 bg-red-50 p-2.5 text-red-800">
            <span className="font-semibold block mb-0.5">Alasan Penolakan</span>
            <p className="whitespace-pre-wrap">{item.alasanPenolakan}</p>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 pt-1 font-mono tabular-nums">
          <span>Diajukan: {formatDateTime(item.createdAt)}</span>
          <div className="flex items-center gap-3">
            <span className="truncate max-w-[200px]">ID: {item.id}</span>
            {canDecideDispensasi && (
              <button
                type="button"
                onClick={() => setDeletingItem(item)}
                className="cursor-pointer inline-flex items-center gap-1 rounded border border-red-200 bg-white px-2 py-1 font-sans text-[11px] font-medium text-red-700 hover:bg-red-50"
              >
                <Trash2 className="h-3 w-3" strokeWidth={1.75} />
                <span>Hapus Pengajuan</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const roleMeta = resolveRoleMeta(roles, allowDevBypass);
  const displayIdentity =
    profile?.fullName || user?.email || (allowDevBypass ? 'Developer' : 'Pengguna');
  const syncTitle = lastSyncTime
    ? `Terakhir sinkron: ${lastSyncTime.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })} WIB`
    : 'Status sinkronisasi';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* ─── HEADER RESMI FLAT (SLIM DI HP) ─── */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-3 py-2 sm:px-6 sm:py-3 flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen((prev) => !prev)}
              className="cursor-pointer lg:hidden rounded-md border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-50 shrink-0"
              aria-label="Menu"
            >
              <Menu className="h-4 w-4" strokeWidth={1.75} />
            </button>

            <PuskesmasLogo
              size="sm"
              textColor="dark"
              showText={true}
              title="UPTD PUSKESMAS CIPATUJAH"
              subtitle="Satu Jendela Layanan & Pemantauan Internal"
              className="min-w-0"
            />
          </div>

          <div className="hidden lg:flex items-center gap-2.5 text-xs">
            <span className="font-mono text-slate-600 tabular-nums">{todayFormatted}</span>
            <span className="text-slate-300">|</span>
            {!isOnline ? (
              <span
                title={syncTitle}
                className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-[11px] font-medium text-red-700"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-red-600" />
                Offline
              </span>
            ) : isConfigured ? (
              <span
                title={syncTitle}
                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                Terhubung
              </span>
            ) : (
              <span
                title={syncTitle}
                className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-800"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                Mode Lokal
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {(user || allowDevBypass) && (
              <div
                title={user?.email || displayIdentity}
                className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs"
              >
                <span className="hidden md:inline max-w-[140px] truncate font-medium text-slate-800">
                  {displayIdentity}
                </span>
                <span
                  className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-semibold ${roleMeta.badgeClass}`}
                >
                  {roleMeta.shortLabel ? (
                    <>
                      <span className="sm:hidden">{roleMeta.shortLabel}</span>
                      <span className="hidden sm:inline">{roleMeta.label}</span>
                    </>
                  ) : (
                    roleMeta.label
                  )}
                </span>
              </div>
            )}
            <Link
              to="/"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Beranda Portal
            </Link>
            {isAuthEnabled && user && (
              <button
                type="button"
                onClick={signOut}
                title="Keluar dari Dashboard"
                className="cursor-pointer inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2 sm:px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span className="hidden sm:inline">Keluar</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* ─── SHELL UTAMA: SIDE MENU KIRI COLLAPSIBLE (TOMBOL TUTUP DI ATAS) ─── */}
      <div className="flex-1 mx-auto w-full max-w-7xl flex relative">
        {isMobileMenuOpen && (
          <div
            className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
            onClick={() => setIsMobileMenuOpen(false)}
          />
        )}

        <aside
          className={`${
            isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
          } fixed lg:static inset-y-0 left-0 z-50 lg:z-20 pt-3 lg:pt-4 pb-6 bg-white lg:bg-transparent border-r border-slate-200 transition-transform duration-150 shrink-0 ${
            isSidebarCollapsed ? 'lg:w-16' : 'w-60 lg:w-56'
          }`}
        >
          <div className="px-3 flex flex-col gap-3">
            {/* Header Drawer Khusus Mobile */}
            <div className="flex lg:hidden items-center justify-between border-b border-slate-200 pb-2.5">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                Menu
              </span>
              <button
                type="button"
                onClick={() => setIsMobileMenuOpen(false)}
                className="cursor-pointer rounded-md border border-slate-200 p-1 text-slate-600 hover:bg-slate-50"
                aria-label="Menu"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>

            {/* Tombol Buka / Lipat Menu di ATAS Sidebar Desktop */}
            <button
              type="button"
              onClick={() => setIsSidebarCollapsed((prev) => !prev)}
              className="hidden lg:flex cursor-pointer items-center justify-between gap-2 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
              title="Menu"
            >
              {isSidebarCollapsed ? (
                <PanelLeftOpen className="h-4 w-4 mx-auto" strokeWidth={1.75} />
              ) : (
                <>
                  <span>Menu</span>
                  <PanelLeftClose className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                </>
              )}
            </button>

            <nav className="space-y-4" aria-label="Menu">
              {sidebarGroups.map((group) => {
                const groupItems = navItems.filter((item) => item.group === group.id);
                if (groupItems.length === 0) return null;
                return (
                  <div key={group.id} className="space-y-1">
                    {!isSidebarCollapsed && (
                      <p className="px-2.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        {group.label}
                      </p>
                    )}
                    {groupItems.map((item) => {
                      const Icon = item.icon;
                      const isActive = activeNav === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleSelectNav(item.id)}
                          title={item.label}
                          className={`cursor-pointer w-full flex items-center justify-between gap-2 rounded-md px-2.5 py-2 text-xs font-medium transition-colors ${
                            isActive
                              ? 'bg-slate-900 text-white'
                              : 'text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                            {!isSidebarCollapsed && (
                              <span className="truncate">{item.label}</span>
                            )}
                          </span>
                          {!isSidebarCollapsed && item.badge !== undefined && (
                            <span
                              className={`font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded-full tabular-nums ${
                                isActive
                                  ? 'bg-white/20 text-white'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {item.badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                );
              })}

              <div className="pt-3 border-t border-slate-200 space-y-1">
                {!isSidebarCollapsed && (
                  <p className="px-2.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Tautan Portal
                  </p>
                )}
                <Link
                  to="/dispensasi"
                  title="Form Dispensasi"
                  className="flex items-center justify-between gap-2 rounded-md px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Plus className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                    {!isSidebarCollapsed && <span className="truncate">Form Dispensasi</span>}
                  </span>
                </Link>
                <a
                  href={SIGAP_PORTAL_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Portal SIGAP"
                  className="flex items-center justify-between gap-2 rounded-md px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <ExternalLink className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                    {!isSidebarCollapsed && <span className="truncate">Portal SIGAP</span>}
                  </span>
                </a>
              </div>
            </nav>
          </div>
        </aside>

        {/* ─── KONTEN UTAMA ─── */}
        <main className="flex-1 min-w-0 px-4 py-5 sm:px-6 space-y-5">
          {pendingDraftsCount > 0 && (
            <div className="flex justify-end">
              <span className="font-mono text-[11px] font-medium rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-amber-800">
                {pendingDraftsCount} DRAFT OFFLINE LOKAL
              </span>
            </div>
          )}

          {/* ─── MENU UTAMA: RINGKASAN SATU JENDELA ─── */}
          {activeNav === 'dashboard' && (
            <div className="space-y-5">
              <TopicSummarySection
                pendingCount={allPendingItems.length}
                todayDispenCount={todayDispenCount}
                isLoading={isLoading}
                activeBencanaCount={activeBencanaCount}
                totalBencanaCount={sigapReports.length}
                todayLabel={todayFormatted}
                onFocusUrgentQueue={handleFocusUrgentQueue}
                onNavigateSection={(sec) => handleSelectNav(sec)}
              />

              {/* Kalender 1 baris rasio 7:3 (Kalender kiri + List dispen kanan) */}
              {canReadDispensasi && <DispensasiCalendar items={items} />}

              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                {/* Kolom Kiri: Antrean Keputusan Hari Ini */}
                {canReadDispensasi && (
                  <div id="perlu-keputusan-hari-ini" className="xl:col-span-7 scroll-mt-20">
                    <section className="rounded-lg border border-slate-200 bg-white p-4 sm:p-5 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-3">
                        <div>
                          <p className="font-mono text-[11px] uppercase tracking-wider text-slate-500">
                            Antrean Mendesak
                          </p>
                          <h1 className="text-base sm:text-lg font-semibold text-slate-900">
                            Perlu Keputusan Hari Ini
                          </h1>
                        </div>
                        <span className="font-mono text-xs font-semibold rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-amber-800 self-start sm:self-center tabular-nums">
                          {isLoading ? 'MEMUAT...' : `${urgentPendingQueue.length} MENDESAK`}
                        </span>
                      </div>

                      {isLoading ? (
                        <div className="space-y-2" aria-label="Memuat antrean mendesak">
                          <div className="h-16 rounded-md border border-slate-200 bg-slate-100 animate-pulse" />
                          <div className="h-16 rounded-md border border-slate-200 bg-slate-100 animate-pulse" />
                        </div>
                      ) : urgentPendingQueue.length === 0 ? (
                        <div className="rounded border border-dashed border-slate-200 bg-slate-50 py-6 px-4 text-center text-xs text-slate-500">
                          Tidak ada pengajuan mendesak untuk hari ini maupun besok.
                        </div>
                      ) : (
                        <div className="divide-y divide-slate-200 border border-slate-200 rounded-md overflow-hidden">
                          {urgentPendingQueue.map((item) => {
                            const isExpanded = expandedIds.has(item.id);
                            return (
                              <div key={item.id} className="bg-white">
                                <div
                                  onClick={() => toggleExpand(item.id)}
                                  className="cursor-pointer p-3 sm:p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                                >
                                  <div className="min-w-0 space-y-1">
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <span className="font-semibold text-sm text-slate-900">
                                        {item.namaPengaju}
                                      </span>
                                      <span className="text-xs text-slate-500">
                                        {item.jobBagian}
                                      </span>
                                      <StatusBadge status={item.status} />
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                                      <span className="font-medium text-slate-800">
                                        {item.jenisDispensasi}
                                        {item.subJenisShift ? ` (${item.subJenisShift})` : ''}
                                      </span>
                                      <span className="text-slate-300">•</span>
                                      <span className="font-mono text-[11px] font-semibold text-amber-800 tabular-nums">
                                        Mulai: {formatDate(item.tanggalMulai)}
                                      </span>
                                      <span className="inline-flex items-center gap-0.5 text-[11px] text-slate-500">
                                        {isExpanded ? (
                                          <>
                                            <ChevronUp className="h-3.5 w-3.5" strokeWidth={1.75} />
                                            <span>Tutup</span>
                                          </>
                                        ) : (
                                          <>
                                            <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.75} />
                                            <span>Detail</span>
                                          </>
                                        )}
                                      </span>
                                    </div>
                                  </div>

                                  {canDecideDispensasi && (
                                    <div
                                      className="flex items-center gap-2 shrink-0"
                                      onClick={(e) => e.stopPropagation()}
                                    >
                                      <Button
                                        variant="secondary"
                                        size="sm"
                                        onClick={() => setRejectingItem(item)}
                                        className="border-red-300 text-red-700 hover:bg-red-50"
                                      >
                                        Tolak
                                      </Button>
                                      <Button
                                        variant="primary"
                                        size="sm"
                                        onClick={() => setApprovingItem(item)}
                                        className="bg-emerald-700 hover:bg-emerald-800 text-white"
                                      >
                                        Terima
                                      </Button>
                                    </div>
                                  )}
                                </div>

                                {isExpanded && renderExpandedDetail(item)}
                              </div>
                            );
                          })}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-slate-500">
                        <span>
                          {allPendingItems.length > urgentPendingQueue.length
                            ? `${allPendingItems.length - urgentPendingQueue.length} pengajuan menunggu lainnya ada di menu Dispensasi.`
                            : `Total seluruh pengajuan tercatat: ${items.length}.`}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleSelectNav('dispensasi')}
                          className="cursor-pointer inline-flex items-center gap-1 font-medium text-slate-800 hover:text-slate-950"
                        >
                          <span>Buka daftar lengkap ({items.length})</span>
                          <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                        </button>
                      </div>
                    </section>
                  </div>
                )}

                {/* Kolom Kanan: Ringkasan Pantauan Bencana Aktif (SIGAP) */}
                <div className={canReadDispensasi ? 'xl:col-span-5' : 'xl:col-span-12'}>
                  <section className="rounded-lg border border-slate-200 bg-white p-4 sm:p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                      <div className="flex items-center gap-2">
                        <AlertTriangle className="h-4 w-4 text-red-600 shrink-0" strokeWidth={1.75} />
                        <h2 className="text-sm font-bold text-slate-900">
                          Pantauan Bencana Aktif (SIGAP)
                        </h2>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleSelectNav('bencana')}
                        className="cursor-pointer rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Lihat Semua Laporan
                      </button>
                    </div>

                    {activeBencanaReports.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        Tidak ada laporan bencana aktif saat ini.
                      </p>
                    ) : (
                      <div className="divide-y divide-slate-200 rounded-md border border-slate-200">
                        {activeBencanaReports.slice(0, 3).map((report) => {
                          const isExpanded = expandedBencanaId === report.id;
                          return (
                            <div key={report.id} className="text-xs">
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedBencanaId((prev) =>
                                    prev === report.id ? null : report.id,
                                  )
                                }
                                className="w-full cursor-pointer text-left p-2.5 hover:bg-slate-50 transition-colors"
                                aria-expanded={isExpanded}
                              >
                                <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                                  <span className="font-semibold text-slate-900">
                                    {report.jenis_bencana} — {report.desa || 'Cipatujah'}
                                  </span>
                                  <div className="flex flex-wrap items-center gap-2">
                                    <StatusBadge status={report.status} />
                                    <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                                      {formatDate(report.waktu_kejadian)}
                                    </span>
                                  </div>
                                </div>
                              </button>
                              {isExpanded && (
                                <div className="border-t border-slate-100 bg-slate-50 px-2.5 py-2 text-[11px] text-slate-600 space-y-0.5">
                                  <p>
                                    <span className="font-medium text-slate-700">Detail lokasi:</span>{' '}
                                    {report.lokasi_detail || report.lokasi || 'Cipatujah'}
                                  </p>
                                  {report.latitude !== null && report.longitude !== null && (
                                    <p className="font-mono text-slate-500">
                                      Koordinat: {report.latitude}, {report.longitude}
                                    </p>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>
                </div>
              </div>
            </div>
          )}

          {/* ─── LAPORAN TREN ─── */}
          {activeNav === 'tren' && (
            <TrendSection
              dispensasiItems={items}
              sigapReports={sigapReports}
            />
          )}

          {/* ─── DAFTAR LENGKAP DISPENSASI ─── */}
          {activeNav === 'dispensasi' && !canReadDispensasi && (
            <section className="rounded-lg border border-amber-200 bg-amber-50 p-5 text-xs text-amber-900 space-y-1.5">
              <h2 className="text-sm font-semibold">Akses Modul Dispensasi Terbatas</h2>
              <p>
                Akun Anda saat ini tidak memiliki izin <code className="font-mono">dispensasi:read</code> untuk melihat atau memproses daftar pengajuan dispensasi.
              </p>
            </section>
          )}
          {activeNav === 'dispensasi' && canReadDispensasi && (
            <div className="space-y-5">
              <DispensasiCalendar items={items} />
                <section className="space-y-3">
                  {/* Toolbar Datar (nempel langsung di background, tanpa kartu pembungkus) */}
                  <div className="space-y-3">
                    <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 border-b border-slate-200 pb-2.5">
                      {/* Tab Status Berangka (satu baris scroll horizontal di mobile) */}
                      <div
                        role="tablist"
                        aria-label="Filter status dispensasi"
                        className="flex items-center gap-4 sm:gap-5 overflow-x-auto whitespace-nowrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                      >
                        {statusChips.map((chip) => {
                          const isActive = filterStatus === chip.value;
                          return (
                            <button
                              key={chip.value}
                              type="button"
                              role="tab"
                              aria-selected={isActive}
                              onClick={() => {
                                setFilterStatus(chip.value);
                                setVisibleDispensasiCount(PAGE_SIZE);
                              }}
                              className={`cursor-pointer shrink-0 inline-flex items-center gap-1.5 border-b-2 pb-2 -mb-[11px] text-xs transition-colors ${
                                isActive
                                  ? 'border-slate-900 font-semibold text-slate-900'
                                  : 'border-transparent font-medium text-slate-500 hover:text-slate-800'
                              }`}
                            >
                              <span>{chip.label}</span>
                              <span
                                className={`font-mono text-[11px] tabular-nums ${
                                  isActive ? 'text-slate-900' : 'text-slate-400'
                                }`}
                              >
                                {chip.count}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      {/* Kanan: Search + Tombol Filter + Tombol ··· */}
                      <div className="flex items-center gap-2 w-full lg:w-auto shrink-0">
                        <div className="relative flex-1 lg:w-64 xl:w-72">
                          <Search
                            className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                            strokeWidth={1.75}
                          />
                          <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => {
                              setSearchQuery(e.target.value);
                              setVisibleDispensasiCount(PAGE_SIZE);
                            }}
                            placeholder="Cari nama pengaju, bagian, atau alasan…"
                            className="h-9 w-full rounded-md border border-slate-300 bg-white pl-8 pr-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-500 focus:outline-none"
                          />
                          {searchQuery && (
                            <button
                              type="button"
                              onClick={() => {
                                setSearchQuery('');
                                setVisibleDispensasiCount(PAGE_SIZE);
                              }}
                              aria-label="Hapus pencarian"
                              className="cursor-pointer absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                            >
                              <X className="h-3.5 w-3.5" strokeWidth={1.75} />
                            </button>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => setIsFilterOpen((prev) => !prev)}
                          aria-expanded={isFilterOpen}
                          className={`cursor-pointer h-9 shrink-0 inline-flex items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors ${
                            isFilterOpen || filterMonth !== 'all' || filterJenis !== 'all'
                              ? 'border-slate-900 bg-slate-900 text-white'
                              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={1.75} />
                          <span>Filter</span>
                          {(filterMonth !== 'all' || filterJenis !== 'all') && (
                            <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                          )}
                        </button>

                        <div className="relative shrink-0" ref={moreMenuRef}>
                          <button
                            type="button"
                            onClick={() => setIsMoreMenuOpen((prev) => !prev)}
                            aria-expanded={isMoreMenuOpen}
                            aria-label="Menu aksi lainnya"
                            className="cursor-pointer h-9 w-9 inline-flex items-center justify-center rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 transition-colors"
                          >
                            <MoreHorizontal className="h-4 w-4" strokeWidth={1.75} />
                          </button>

                          {isMoreMenuOpen && (
                            <div
                              role="menu"
                              className="absolute right-0 mt-1.5 w-48 rounded-md border border-slate-200 bg-white py-1 shadow-lg z-20 text-xs"
                            >
                              <button
                                type="button"
                                role="menuitem"
                                disabled={filteredAndSortedItems.length === 0}
                                onClick={() => {
                                  exportDispensasiToCsv(
                                    filteredAndSortedItems,
                                    filterMonth === 'all' ? '' : filterMonth,
                                  );
                                  setIsMoreMenuOpen(false);
                                }}
                                className="cursor-pointer w-full flex items-center gap-2 px-3 py-2 text-left text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                <Download className="h-3.5 w-3.5 text-slate-500" strokeWidth={1.75} />
                                <span>Export CSV</span>
                              </button>

                              {!isArchiveLoaded && isConfigured && isOnline && (
                                <button
                                  type="button"
                                  role="menuitem"
                                  disabled={isLoading}
                                  onClick={() => {
                                    loadFullArchive();
                                    setIsMoreMenuOpen(false);
                                  }}
                                  className="cursor-pointer w-full flex items-center gap-2 px-3 py-2 text-left text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                                >
                                  <ClipboardCheck className="h-3.5 w-3.5 text-slate-500" strokeWidth={1.75} />
                                  <span>Muat Arsip Lama</span>
                                </button>
                              )}

                              {isConfigured && isOnline && (
                                <button
                                  type="button"
                                  role="menuitem"
                                  disabled={isSyncing}
                                  onClick={() => {
                                    triggerSync();
                                    setIsMoreMenuOpen(false);
                                  }}
                                  className="cursor-pointer w-full flex items-center justify-between gap-2 px-3 py-2 text-left text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                                >
                                  <span className="flex items-center gap-2">
                                    <RefreshCw
                                      className={`h-3.5 w-3.5 text-slate-500 ${isSyncing ? 'animate-spin' : ''}`}
                                      strokeWidth={1.75}
                                    />
                                    <span>Sinkronkan</span>
                                  </span>
                                  {pendingDraftsCount > 0 && (
                                    <span className="font-mono text-[10px] rounded-full bg-amber-100 px-1.5 py-0.5 text-amber-800">
                                      {pendingDraftsCount}
                                    </span>
                                  )}
                                </button>
                              )}

                              <button
                                type="button"
                                role="menuitem"
                                disabled={isLoading || isSyncing}
                                onClick={() => {
                                  refresh();
                                  setIsMoreMenuOpen(false);
                                }}
                                className="cursor-pointer w-full flex items-center gap-2 px-3 py-2 text-left text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                              >
                                <RefreshCw
                                  className={`h-3.5 w-3.5 text-slate-500 ${isLoading ? 'animate-spin' : ''}`}
                                  strokeWidth={1.75}
                                />
                                <span>Muat Ulang</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Panel Filter Berlabel (pola GOV.UK) */}
                    {isFilterOpen && (
                      <div className="flex flex-wrap items-end gap-4 pb-1">
                        <div className="flex flex-col gap-1 min-w-[170px]">
                          <label
                            htmlFor="filter-bulan-dispensasi"
                            className="text-xs font-medium text-slate-700"
                          >
                            Bulan
                          </label>
                          <select
                            id="filter-bulan-dispensasi"
                            value={filterMonth}
                            onChange={(e) => {
                              setFilterMonth(e.target.value);
                              setVisibleDispensasiCount(PAGE_SIZE);
                            }}
                            className="h-9 rounded-md border border-slate-300 bg-white px-3 text-xs text-slate-800 focus:border-slate-500 focus:outline-none"
                          >
                            {monthOptions.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="flex flex-col gap-1 min-w-[200px]">
                          <label
                            htmlFor="filter-jenis-dispensasi"
                            className="text-xs font-medium text-slate-700"
                          >
                            Jenis Dispensasi
                          </label>
                          <select
                            id="filter-jenis-dispensasi"
                            value={filterJenis}
                            onChange={(e) => {
                              setFilterJenis(e.target.value);
                              setVisibleDispensasiCount(PAGE_SIZE);
                            }}
                            className="h-9 rounded-md border border-slate-300 bg-white px-3 text-xs text-slate-800 focus:border-slate-500 focus:outline-none"
                          >
                            {jenisOptions.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        {(filterMonth !== 'all' || filterJenis !== 'all') && (
                          <button
                            type="button"
                            onClick={() => {
                              setFilterMonth('all');
                              setFilterJenis('all');
                              setVisibleDispensasiCount(PAGE_SIZE);
                            }}
                            className="cursor-pointer h-9 px-2 text-xs font-medium text-slate-600 underline hover:text-slate-900"
                          >
                            Reset filter
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {isLoading && (
                    <div className="rounded-lg border border-slate-200 bg-white py-8 text-center text-xs text-slate-500">
                      Memuat daftar pengajuan dispensasi...
                    </div>
                  )}

                  {!isLoading && error && (
                    <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-xs text-red-700" role="alert">
                      <p className="font-semibold">Gagal memuat data</p>
                      <p className="mt-1">{error}</p>
                    </div>
                  )}

                  {/* Empty State: satu baris di dalam kartu daftar */}
                  {!isLoading && !error && filteredAndSortedItems.length === 0 && (
                    <div className="rounded-lg border border-slate-200 bg-white px-4 py-4 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-slate-600">
                        {items.length === 0
                          ? 'Belum ada pengajuan dispensasi'
                          : 'Tidak ada pengajuan sesuai filter'}
                      </span>
                      {items.length === 0 ? (
                        <Link
                          to="/dispensasi"
                          className="font-medium text-slate-900 underline hover:text-slate-700"
                        >
                          Bagikan tautan formulir
                        </Link>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setFilterStatus('all');
                            setFilterJenis('all');
                            setFilterMonth('all');
                            setSearchQuery('');
                            setVisibleDispensasiCount(PAGE_SIZE);
                          }}
                          className="cursor-pointer font-medium text-slate-900 underline hover:text-slate-700"
                        >
                          Reset semua filter
                        </button>
                      )}
                    </div>
                  )}

                  {/* Kartu Daftar Pengajuan */}
                  {!isLoading && !error && paginatedItems.length > 0 && (
                    <div className="space-y-3">
                      <div className="rounded-lg border border-slate-200 bg-white divide-y divide-slate-200 overflow-hidden">
                        {paginatedItems.map((item) => {
                          const isPending = item.status === DISPENSASI_STATUS.MENUNGGU_PERSETUJUAN;
                          const isExpanded = expandedIds.has(item.id);

                          return (
                            <div key={item.id}>
                              <div
                                onClick={() => toggleExpand(item.id)}
                                className="cursor-pointer px-4 py-3 hover:bg-slate-50/70 transition-colors"
                              >
                                {/* Mobile (< sm): Baris 1 nama + status, Baris 2 bagian · jenis · mulai */}
                                <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                                  <div className="min-w-0">
                                    <div className="flex items-center justify-between gap-2 sm:justify-start">
                                      <div className="flex items-center gap-2 min-w-0">
                                        <span className="font-semibold text-sm text-slate-900 truncate">
                                          {item.namaPengaju}
                                        </span>
                                        <span className="hidden sm:inline text-xs text-slate-500">
                                          {item.jobBagian}
                                        </span>
                                        <span className="hidden sm:inline text-xs text-slate-700">
                                          {item.jenisDispensasi}
                                          {item.subJenisShift ? ` (${item.subJenisShift})` : ''}
                                        </span>
                                      </div>
                                      <div className="sm:hidden shrink-0" onClick={(e) => e.stopPropagation()}>
                                        <StatusBadge status={item.status} />
                                      </div>
                                    </div>

                                    <p className="sm:hidden text-xs text-slate-500 mt-0.5 truncate">
                                      {item.jobBagian} · {item.jenisDispensasi} · Mulai {formatDate(item.tanggalMulai)}
                                    </p>
                                  </div>

                                  <div
                                    className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <span className="hidden sm:inline font-mono text-[11px] text-slate-500 tabular-nums">
                                      Mulai {formatDate(item.tanggalMulai)}
                                    </span>
                                    <div className="hidden sm:block">
                                      <StatusBadge status={item.status} />
                                    </div>
                                    {isPending && canDecideDispensasi && (
                                      <div className="flex items-center gap-1.5 pt-1 sm:pt-0">
                                        <Button
                                          variant="secondary"
                                          size="sm"
                                          onClick={() => setRejectingItem(item)}
                                          className="border-red-300 text-red-700 hover:bg-red-50"
                                        >
                                          Tolak
                                        </Button>
                                        <Button
                                          variant="primary"
                                          size="sm"
                                          onClick={() => setApprovingItem(item)}
                                          className="bg-emerald-700 hover:bg-emerald-800 text-white"
                                        >
                                          Terima
                                        </Button>
                                      </div>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => toggleExpand(item.id)}
                                      aria-label={isExpanded ? 'Tutup detail' : 'Lihat detail'}
                                      className="cursor-pointer ml-auto sm:ml-0 inline-flex items-center text-slate-400 hover:text-slate-700"
                                    >
                                      {isExpanded ? (
                                        <ChevronUp className="h-4 w-4" strokeWidth={1.75} />
                                      ) : (
                                        <ChevronDown className="h-4 w-4" strokeWidth={1.75} />
                                      )}
                                    </button>
                                  </div>
                                </div>
                              </div>

                              {isExpanded && renderExpandedDetail(item)}
                            </div>
                          );
                        })}
                      </div>

                      {filteredAndSortedItems.length > paginatedItems.length && (
                        <div className="pt-1 flex items-center justify-center">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setVisibleDispensasiCount((prev) => prev + PAGE_SIZE)}
                          >
                            Tampilkan {Math.min(PAGE_SIZE, filteredAndSortedItems.length - paginatedItems.length)} lagi ({paginatedItems.length}/{filteredAndSortedItems.length})
                          </Button>
                        </div>
                      )}
                    </div>
                  )}
                </section>
              </div>
              )}

              {/* PANTAUAN BENCANA */}
              {activeNav === 'bencana' && <BencanaCardList />}

          {/* ─── PETA TERPADU CIPATUJAH ─── */}
          {activeNav === 'peta' && canReadPeta && (
            <Suspense
              fallback={
                <div className="min-h-[420px] flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 text-sm">
                  <div className="flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin text-slate-500" strokeWidth={1.75} />
                    <span className="font-medium">Memuat peta Cipatujah...</span>
                  </div>
                </div>
              }
            >
              <CipatujahMapView sigapReports={sigapReports} />
            </Suspense>
          )}
        </main>
      </div>

      <Footer maxWidth="full" />

      <RejectModal
        isOpen={Boolean(rejectingItem)}
        applicantName={rejectingItem?.namaPengaju || ''}
        onClose={() => setRejectingItem(null)}
        onConfirm={handleConfirmReject}
      />

      <Dialog
        isOpen={Boolean(approvingItem)}
        onClose={() => setApprovingItem(null)}
        title="Konfirmasi Pemberian Dispensasi"
        description={`Pastikan Anda telah memberikan dispensasi untuk "${approvingItem?.namaPengaju}" secara manual di aplikasi Sadasbor Pemkab Tasikmalaya.`}
        confirmText="Ya, Sudah Diberikan di Sadasbor"
        confirmVariant="primary"
        onConfirm={handleConfirmApprove}
        isConfirmLoading={isApproving}
        cancelText="Batal"
        icon={<CheckCircle2 className="h-5 w-5 text-emerald-700" strokeWidth={1.75} />}
      />

      <Dialog
        isOpen={Boolean(deletingItem)}
        onClose={() => setDeletingItem(null)}
        title="Konfirmasi Hapus Pengajuan"
        description={`Pengajuan atas nama "${deletingItem?.namaPengaju}" akan dihapus permanen dan tidak bisa dikembalikan.`}
        confirmText="Ya, Hapus Pengajuan"
        confirmVariant="danger"
        onConfirm={handleConfirmDelete}
        isConfirmLoading={isDeleting}
        cancelText="Batal"
        icon={<Trash2 className="h-5 w-5 text-red-700" strokeWidth={1.75} />}
      />
    </div>
  );
}
