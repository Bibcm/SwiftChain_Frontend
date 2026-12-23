import { useCallback, useEffect, useRef, useState } from 'react';
import debounce from 'lodash.debounce';
import { fetchPlaceSuggestions, PlaceSuggestion } from '@/services/places';
import { getErrorMessage } from '@/lib/errors';

/** Wait after the last keystroke before the Places API is called. */
export const ADDRESS_AUTOCOMPLETE_DEBOUNCE_MS = 300;

export function useAddressAutocomplete() {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<PlaceSuggestion | null>(null);
  // Identifies the newest request so a slower, older response cannot
  // overwrite suggestions for what the user has typed since.
  const latestRequest = useRef(0);
  // Label of the suggestion the user picked, written into the input by select().
  const selectedLabel = useRef<string | null>(null);
  const debouncedFetch = useRef<ReturnType<typeof debounce<(q: string) => Promise<void>>> | null>(null);

  const runFetch = useCallback(async (q: string) => {
    const requestId = ++latestRequest.current;
    setError(null);
    setSelected(null);
    if (!q) {
      setSuggestions([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetchPlaceSuggestions(q);
      if (requestId !== latestRequest.current) return;
      setSuggestions(res);
    } catch (e: unknown) {
      if (requestId !== latestRequest.current) return;
      setError(getErrorMessage(e, 'Unable to load address suggestions'));
    } finally {
      if (requestId === latestRequest.current) setLoading(false);
    }
  }, []);

  // Declared before the query effect so the debounced function exists when
  // that effect first runs.
  useEffect(() => {
    const fetchLater = debounce(runFetch, ADDRESS_AUTOCOMPLETE_DEBOUNCE_MS);
    debouncedFetch.current = fetchLater;
    return () => {
      // Drop any call still waiting on the timer and ignore one already in
      // flight once the input is gone.
      fetchLater.cancel();
      latestRequest.current += 1;
      debouncedFetch.current = null;
    };
  }, [runFetch]);

  useEffect(() => {
    // Choosing a suggestion writes its label into the input; that is not new
    // typing, so it must not search again and clear the selection.
    if (selectedLabel.current !== null && query === selectedLabel.current) return;
    selectedLabel.current = null;
    debouncedFetch.current?.(query);
  }, [query]);

  const select = (s: PlaceSuggestion) => {
    debouncedFetch.current?.cancel();
    latestRequest.current += 1;
    selectedLabel.current = s.place_name;
    setSelected(s);
    setQuery(s.place_name);
    setSuggestions([]);
    setLoading(false);
  };

  return { query, setQuery, loading, suggestions, error, selected, select } as const;
}
