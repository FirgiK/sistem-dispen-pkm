import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';

// Dynamic Import (Code Splitting): hanya unduh halaman saat dibuka pengguna
const DispensasiFormPage = lazy(() =>
  import('./features/dispensasi/DispensasiFormPage')
);
const DashboardAuthGate = lazy(() =>
  import('./features/dashboard/DashboardAuthGate')
);
const PortalLayananPage = lazy(() =>
  import('./features/portal/PortalLayananPage')
);
const ComingSoonPage = lazy(() =>
  import('./features/portal/ComingSoonPage')
);

function PageLoadingFallback() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-600 text-sm">
      <div className="flex items-center gap-2">
        <Loader2 className="h-4 w-4 animate-spin text-slate-500" strokeWidth={1.75} />
        <span className="font-medium">Memuat halaman...</span>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<PageLoadingFallback />}>
        <Routes>
          {/* Halaman utama: Landing Page Portal Layanan */}
          <Route path="/" element={<PortalLayananPage />} />

          {/* Redirect rute lama ke halaman utama */}
          <Route path="/layanan" element={<Navigate to="/" replace />} />
          <Route path="/portal" element={<Navigate to="/" replace />} />

          {/* Template Halaman Coming Soon untuk layanan yang belum dihubungkan */}
          <Route path="/coming-soon" element={<ComingSoonPage />} />

          {/* Form pengajuan dispensasi — satu link, tanpa login */}
          <Route path="/dispensasi" element={<DispensasiFormPage />} />

          {/* Dashboard Terpadu Puskesmas (Auth Gate ringan sebelum memuat chunk dashboard) */}
          <Route path="/dashboard" element={<DashboardAuthGate />} />

          {/* Catch-all: semua rute tidak dikenal diarahkan ke halaman utama */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
