'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api-client';
import type { NoteSearchResult } from '@/lib/api-types';
import { Card, Input } from '@/components/ui';
import { Link } from '@/i18n/navigation';

/** Debounces `value` by `delayMs` -- local to this component since nothing else
 * in the app needs it yet (see react-patterns: don't abstract before a second use). */
function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}

export function NoteSearch() {
  const t = useTranslations('noteSearch');
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebouncedValue(query.trim(), 300);

  const { data: results, isFetching, isError, refetch } = useQuery<NoteSearchResult[]>({
    queryKey: ['notes-search', debouncedQuery],
    queryFn: () => apiFetch<NoteSearchResult[]>(`/notes/search?q=${encodeURIComponent(debouncedQuery)}`),
    enabled: debouncedQuery.length > 0,
  });

  return (
    <div className="relative w-full max-w-sm">
      <svg className="pointer-events-none absolute start-3 top-1/2 z-10 -translate-y-1/2 text-muted" viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5"/><path d="m13 13 4 4"/></svg>
      <Input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={t('placeholder')}
        aria-label={t('placeholder')}
        aria-expanded={debouncedQuery.length > 0}
        aria-controls="note-search-results"
        className="ps-10 pe-10"
        onKeyDown={(event) => { if (event.key === 'Escape' && query) setQuery(''); }}
      />
      {query && <button type="button" aria-label={t('clearSearch')} onClick={() => setQuery('')} className="absolute end-1 top-1/2 z-10 inline-flex min-h-10 min-w-10 -translate-y-1/2 items-center justify-center rounded-[var(--radius-input)] text-muted hover:bg-paper-2 hover:text-print focus-visible:outline-2 focus-visible:outline-focus">×</button>}

      {debouncedQuery.length > 0 && (
        <div id="note-search-results" role="region" aria-label={t('results')} className="absolute top-full right-0 left-0 z-[var(--z-dropdown)] mt-1.5">
          <Card className="max-h-80 overflow-y-auto divide-y divide-rule">
            {isFetching && <p className="px-4 py-3 text-sm text-muted">{t('loading')}</p>}
            {isError && <div className="px-4 py-3 text-sm text-error" role="alert"><p>{t('error')}</p><button type="button" onClick={() => void refetch()} className="mt-1 underline underline-offset-4">{t('retry')}</button></div>}
            {!isFetching && !isError && results?.length === 0 && <div className="px-4 py-3 text-sm text-muted"><p>{t('empty')}</p><button type="button" onClick={() => setQuery('')} className="mt-1 text-print underline underline-offset-4">{t('clearSearch')}</button></div>}
            {!isError && results?.map((result) => (
              <Link
                key={result.id}
                href={`/notes/${result.id}`}
                className="block px-4 py-2.5 text-sm text-print hover:bg-paper-2 focus-visible:outline-2 focus-visible:outline-focus"
                onClick={() => setQuery('')}
              >
                {result.title || t('untitled')}
              </Link>
            ))}
          </Card>
        </div>
      )}
    </div>
  );
}
