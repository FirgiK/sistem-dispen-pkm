import { lazy, Suspense } from 'react';
import type { User } from '@supabase/supabase-js';
import { Loader2 } from 'lucide-react';
import type { AuthProfile, PermissionId } from '../../types/auth';
import { LoginPage, useAuthSession } from '../auth';

const DashboardPage = lazy(() => import('./DashboardPage'));

export interface VerifiedDashboardAuth {
  isAuthEnabled: boolean;
  allowDevBypass: boolean;
  user: User | null;
  profile: AuthProfile | null;
  roles: string[];
  hasPermission: (permission: PermissionId) => boolean;
  signOut: () => Promise<void>;
}

/**
 * Gerbang autentikasi ringan untuk rute /dashboard.
 * Chunk DashboardPage (kalender, grafik, peta) hanya diunduh setelah sesi & RBAC terverifikasi.
 */
export default function DashboardAuthGate() {
  const {
    isSupabaseConfigured: isAuthEnabled,
    user,
    profile,
    roles,
    permissions,
    hasPermission,
    isLoading: isAuthLoading,
    authError,
    signIn,
    signOut,
  } = useAuthSession();

  const allowDevBypass = import.meta.env.DEV && !isAuthEnabled;

  if (isAuthLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-600 text-sm">
        <div className="flex items-center gap-2">
          <Loader2 className="h-4 w-4 animate-spin text-slate-500" strokeWidth={1.75} />
          <span className="font-medium">Memeriksa sesi login...</span>
        </div>
      </div>
    );
  }

  if (import.meta.env.PROD && !isAuthEnabled) {
    return (
      <LoginPage
        onSignIn={signIn}
        authError="Konfigurasi server autentikasi belum aktif. Hubungi Administrator IT."
      />
    );
  }

  if (isAuthEnabled && !user) {
    return <LoginPage onSignIn={signIn} authError={authError} />;
  }

  if (isAuthEnabled && user && (!profile?.isActive || permissions.size === 0)) {
    return (
      <LoginPage
        onSignIn={signIn}
        authError={authError}
        authenticatedWithoutAccess={{
          email: profile?.email || user.email || '-',
          isInactive: profile ? !profile.isActive : false,
          onSignOut: signOut,
        }}
      />
    );
  }

  const verifiedAuth: VerifiedDashboardAuth = {
    isAuthEnabled,
    allowDevBypass,
    user,
    profile,
    roles,
    hasPermission,
    signOut,
  };

  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-600 text-sm">
          <div className="flex items-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin text-slate-500" strokeWidth={1.75} />
            <span className="font-medium">Memuat dashboard...</span>
          </div>
        </div>
      }
    >
      <DashboardPage auth={verifiedAuth} />
    </Suspense>
  );
}
