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

  const { data: results, isFetching } = useQuery<NoteSearchResult[]>({
    queryKey: ['notes-search', debouncedQuery],
    queryFn: () => apiFetch<NoteSearchResult[]>(`/notes/search?q=${encodeURIComponent(debouncedQuery)}`),
    enabled: debouncedQuery.length > 0,
  });

  return (
    <div className="relative w-full max-w-sm">
      <Input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={t('placeholder')}
        aria-label={t('placeholder')}
      />

      {debouncedQuery.length > 0 && (
        <Card className="absolute top-full right-0 left-0 z-[var(--z-dropdown)] mt-1.5 max-h-80 overflow-y-auto divide-y divide-rule">
          {isFetching && <p className="px-4 py-3 text-sm text-muted">{t('loading')}</p>}
          {!isFetching && results?.length === 0 && <p className="px-4 py-3 text-sm text-muted">{t('empty')}</p>}
          {results?.map((result) => (
            <Link
              key={result.id}
              href={`/notes/${result.id}`}
              className="block px-4 py-2.5 text-sm text-print hover:bg-paper-2"
              onClick={() => setQuery('')}
            >
              {result.title || t('untitled')}
            </Link>
          ))}
        </Card>
      )}
    </div>
  );
}
