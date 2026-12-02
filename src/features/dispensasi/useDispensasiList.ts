import { useEffect, useState, useCallback } from 'react';
import {
  fetchMergedDispensasiList,
  updateDispensasiDecision,
  deleteDispensasi,
  syncPendingDrafts,
  type MergedDispensasiItem,
} from '../../lib/dispensasi-sync';
import { getPendingDispensasiDrafts } from '../../lib/offline-storage';
import { isSupabaseConfigured } from '../../lib/supabase';
import type { DispensasiStatus } from '../../types/dispensasi';

export function useDispensasiList(enabled = true) {
  const [items, setItems] = useState<MergedDispensasiItem[]>([]);
  const [isLoading, setIsLoading] = useState(enabled);
  const [error, setError] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isArchiveLoaded, setIsArchiveLoaded] = useState(false);
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [pendingDraftsCount, setPendingDraftsCount] = useState(0);
  const [lastSyncTime, setLastSyncTime] = useState<Date | null>(null);

  const checkPendingDrafts = useCallback(async () => {
    try {
      const drafts = await getPendingDispensasiDrafts();
      setPendingDraftsCount(drafts.length);
    } catch {
      setPendingDraftsCount(0);
    }
  }, []);

  const fetchList = useCallback(async (withArchive = isArchiveLoaded) => {
    if (!enabled) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchMergedDispensasiList({ includeArchive: withArchive });
      setItems(data);
      await checkPendingDrafts();
      if (isSupabaseConfigured && navigator.onLine) {
        setLastSyncTime(new Date());
      }
    } catch {
      setError('Gagal memuat daftar pengajuan. Periksa koneksi internet Anda.');
    } finally {
      setIsLoading(false);
    }
  }, [checkPendingDrafts, enabled, isArchiveLoaded]);

  const loadFullArchive = useCallback(async () => {
    setIsArchiveLoaded(true);
    await fetchList(true);
  }, [fetchList]);

  const triggerSync = useCallback(async () => {
    if (!enabled || !isSupabaseConfigured || !navigator.onLine) return;
    setIsSyncing(true);
    try {
      await syncPendingDrafts();
      await fetchList();
      setLastSyncTime(new Date());
    } finally {
      setIsSyncing(false);
    }
  }, [enabled, fetchList]);

  const giveDecision = useCallback(
    async (
      item: MergedDispensasiItem,
      newStatus: DispensasiStatus,
      alasanPenolakan?: string,
    ) => {
      await updateDispensasiDecision(item, newStatus, alasanPenolakan);
      await fetchList();
    },
    [fetchList],
  );

  const removeDispensasi = useCallback(
    async (item: MergedDispensasiItem) => {
      await deleteDispensasi(item);
      await fetchList();
    },
    [fetchList],
  );

  // Monitor status online / offline
  useEffect(() => {
    function handleOnline() {
      setIsOnline(true);
      triggerSync();
    }
    function handleOffline() {
      setIsOnline(false);
    }

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [triggerSync]);

  useEffect(() => {
    fetchList();
  }, [fetchList]);

  return {
    items,
    isLoading,
    isSyncing,
    isArchiveLoaded,
    error,
    isOnline,
    isConfigured: isSupabaseConfigured,
    pendingDraftsCount,
    lastSyncTime,
    refresh: () => fetchList(),
    loadFullArchive,
    triggerSync,
    giveDecision,
    removeDispensasi,
  };
}
