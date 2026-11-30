import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Baby,
  BarChart3,
  Building2,
  ClipboardCheck,
  ExternalLink,
  LayoutDashboard,
  LogIn,
  Package,
} from 'lucide-react';
import { PageLayout, PuskesmasLogo } from '../../components';
import { SIGAP_PORTAL_URL } from '../../config/bencana';

interface ActiveServiceItem {
  id: string;
  title: string;
  description: string;
  icon: typeof ClipboardCheck;
  href: string;
  actionLabel: string;
  isExternal?: boolean;
}

interface UpcomingServiceItem {
  id: string;
  title: string;
  icon: typeof Package;
  href: string;
}

const activeServices: ActiveServiceItem[] = [
  {
    id: 'dispensasi',
    title: 'Pengajuan Dispensasi',
    description:
      'Pengajuan izin shift kerja malam/sore, dinas luar, tugas lapangan, dan pengganti cuti.',
    icon: ClipboardCheck,
    href: '/dispensasi',
    actionLabel: 'Buka Formulir',
  },
  {
    id: 'sigap',
    title: 'Pelaporan Bencana (SIGAP)',
    description:
      'Portal pelaporan kejadian bencana dan respon tanggap darurat di wilayah kerja Cipatujah.',
    icon: AlertTriangle,
    href: SIGAP_PORTAL_URL,
    actionLabel: 'Buka Portal SIGAP',
    isExternal: true,
  },
];

const upcomingServices: UpcomingServiceItem[] = [
  {
    id: 'ekir',
    title: 'Inventaris Ruangan (e-KIR)',
    icon: Package,
    href: '/coming-soon?app=e-KIR',
  },
  {
    id: 'simadu',
    title: 'Layanan Posyandu (SIMADU)',
    icon: Baby,
    href: '/coming-soon?app=SIMADU',
  },
  {
    id: 'kinerja',
    title: 'Laporan Kinerja Periode',
    icon: BarChart3,
    href: '/coming-soon?app=Laporan%20Kinerja',
  },
  {
    id: 'lainnya',
    title: 'Layanan Mandiri Lainnya',
    icon: Building2,
    href: '/coming-soon?app=Layanan%20Lainnya',
  },
];

function hasLocalAuthSession(): boolean {
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key && key.startsWith('sb-') && key.endsWith('-auth-token')) {
        const raw = localStorage.getItem(key);
        if (raw && raw.includes('access_token')) return true;
      }
    }
  } catch {
    // Abaikan jika localStorage tidak tersedia
  }
  return false;
}

export default function PortalLayananPage() {
  const isLoggedIn = hasLocalAuthSession();

  return (
    <PageLayout
      variant="dashboard"
      title={
        <PuskesmasLogo
          size="md"
          textColor="dark"
          showText={true}
          title="UPTD PUSKESMAS CIPATUJAH"
          subtitle="Satu Jendela Layanan & Pemantauan Internal"
        />
      }
      headerRight={
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 transition-colors"
        >
          {isLoggedIn ? (
            <>
              <LayoutDashboard className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Buka Dashboard</span>
            </>
          ) : (
            <>
              <LogIn className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Masuk</span>
            </>
          )}
        </Link>
      }
    >
      <div className="space-y-6">
        {/* Hero Ringkas */}
        <section className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6">
          <p className="font-mono text-[11px] uppercase tracking-wider text-slate-500">
            Satu Jendela Layanan Petugas
          </p>
          <h1 className="mt-1 text-lg sm:text-xl font-semibold text-slate-900 tracking-tight">
            Portal Layanan Internal Puskesmas Cipatujah
          </h1>
          <p className="mt-1.5 text-xs sm:text-sm text-slate-600 max-w-2xl leading-relaxed">
            Pilih layanan di bawah ini untuk memulai pengajuan tugas atau pelaporan data tanpa perlu login.
          </p>
        </section>

        {/* Layanan Aktif */}
        <section className="space-y-2.5">
          <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Layanan Aktif
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {activeServices.map((service) => {
              const Icon = service.icon;
              const content = (
                <div className="h-full flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-5 hover:border-slate-400 transition-colors">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-slate-700">
                        <Icon className="h-4 w-4" strokeWidth={1.75} />
                      </div>
                      <span className="font-mono text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full border bg-emerald-50 text-emerald-800 border-emerald-200">
                        AKTIF
                      </span>
                    </div>
                    <h3 className="font-semibold text-sm sm:text-base text-slate-900">
                      {service.title}
                    </h3>
                    <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                      {service.description}
                    </p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-medium text-slate-900">
                    <span>{service.actionLabel}</span>
                    {service.isExternal ? (
                      <ExternalLink className="h-3.5 w-3.5 text-slate-400" strokeWidth={1.75} />
                    ) : (
                      <ArrowRight className="h-3.5 w-3.5 text-slate-400" strokeWidth={1.75} />
                    )}
                  </div>
                </div>
              );

              return service.isExternal ? (
                <a
                  key={service.id}
                  href={service.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block h-full focus:outline-none"
                >
                  {content}
                </a>
              ) : (
                <Link
                  key={service.id}
                  to={service.href}
                  className="block h-full focus:outline-none"
                >
                  {content}
                </Link>
              );
            })}
          </div>
        </section>

        <hr className="border-t border-slate-300" />

        {/* Integrasi Layanan Lainnya (Kartu Kosong Ringkas) */}
        <section className="space-y-2.5">
          <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Segera Terhubung
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {upcomingServices.map((service) => {
              const Icon = service.icon;
              return (
                <Link
                  key={service.id}
                  to={service.href}
                  className="group flex items-center gap-3 rounded-lg border border-dashed border-slate-300 bg-slate-50/60 p-3.5 hover:bg-white hover:border-slate-400 transition-colors"
                >
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500 group-hover:text-slate-700">
                    <Icon className="h-4 w-4" strokeWidth={1.75} />
                  </div>
                  <span className="text-xs font-medium text-slate-700 group-hover:text-slate-900 leading-snug">
                    {service.title}
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      </div>
    </PageLayout>
  );
}
