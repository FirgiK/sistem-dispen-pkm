import { useState, useEffect, useCallback } from 'react';
import { fetchLaporanBencana } from '../../lib/sigap-api';
import type { SigapBencanaReport } from '../../types/bencana';

export function useSigapBencanaList(enabled = true) {
  const [items, setItems] = useState<SigapBencanaReport[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(enabled);
  const [error, setError] = useState<string | null>(null);

  const fetchReports = useCallback(async () => {
    if (!enabled) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setError(null);

    const res = await fetchLaporanBencana();

    if (res.error) {
      setError(res.error);
      setItems([]);
    } else {
      setItems(res.data);
    }
    setIsLoading(false);
  }, [enabled]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  return {
    items,
    isLoading,
    error,
    refresh: fetchReports,
  };
}
