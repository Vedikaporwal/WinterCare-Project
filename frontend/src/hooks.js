import { useCallback, useEffect, useState } from 'react';
import { parseError } from './services/api';

/** Loads data with loading/error state and a reload() function. */
export function useFetch(fn, deps = []) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try { setData(await fn()); setError(''); } catch (e) { setError(parseError(e).message); } finally { setLoading(false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => { load(); }, [load]);
  return { data, error, loading, reload: load, setData };
}
