'use client';

import { useTranslations } from 'next-intl';
import { useEffect } from 'react';
import { Link, usePathname, useRouter } from '@/i18n/navigation';
import { useAuthActions, useSession } from '@/lib/auth/use-session';
import { LanguageSwitcher } from '@/components/language-switcher';

const NAV = [
  { href: '/todos', key: 'todos', num: '01' },
  { href: '/calendar', key: 'calendar', num: '02' },
  { href: '/sections', key: 'sections', num: '03' },
  { href: '/notes', key: 'notes', num: '04' },
  { href: '/settings/billing', key: 'billing', num: '05' },
] as const;

// Client-rendered, requires auth. proxy.ts (a UX-only hint based on a non-sensitive
// cookie, never the real token) already redirects obviously-logged-out visitors before
// this even mounts -- this effect is the belt-and-suspenders fallback for the cases
// proxy.ts can't see (e.g. the hint cookie is stale). The API independently verifies
// every request regardless (architecture doc §13) -- this is never the real security
// boundary, just a faster UX than waiting for a 401 on first fetch.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  const t = useTranslations('nav');
  const { user, isLoading } = useSession();
  const { logout } = useAuthActions();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace('/login');
    }
  }, [isLoading, user, router]);

  if (isLoading || !user) {
    return <div className="p-8 text-sm text-muted">{t('loading')}</div>;
  }

  return (
    // h-screen (a viewport unit), not min-h-full (a percentage): a percentage chain
    // only resolves against an ancestor with a *definite* height, and body's height
    // here comes from min-height, which doesn't count. On short pages (Todos,
    // Calendar) that chain silently failed and the shell only grew to fit its content
    // -- the sidebar looked full-height on the Section detail page only because that
    // page's own content happened to be tall enough to cover the viewport anyway.
    <div className="flex h-screen">
      <aside className="flex w-60 flex-col border-r rtl:border-r-0 rtl:border-l border-rule bg-paper-2 px-5 py-6">
        <Link href="/todos" className="font-display text-xl text-ink">
          {t('brand')}
        </Link>
        <nav className="mt-8 flex flex-col gap-1">
          {NAV.map((item) => {
            const active = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`group flex items-center gap-3 rounded-[var(--radius-input)] px-3 py-2 text-sm transition-colors duration-[var(--dur-short)] ${
                  active ? 'bg-board text-board-type' : 'text-muted hover:bg-paper-3 hover:text-ink'
                }`}
              >
                <span className={`font-outlier text-xs ${active ? 'text-board-type' : 'text-muted group-hover:text-ink'}`}>
                  {item.num}
                </span>
                {t(item.key)}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto space-y-3 border-t border-rule pt-4">
          <LanguageSwitcher />
          <Link
            href="/settings/profile"
            className="block rounded-[var(--radius-input)] px-3 py-2 text-sm text-muted hover:bg-paper-3 hover:text-ink"
          >
            {t('profile')}
          </Link>
          <button
            onClick={() => logout().then(() => router.push('/login'))}
            className="w-full rounded-[var(--radius-input)] px-3 py-2 text-left text-sm text-muted hover:bg-paper-3 hover:text-accent-2"
          >
            {t('logout')}
          </button>
        </div>
      </aside>
      <main className="flex-1 overflow-y-auto p-10">{children}</main>
    </div>
  );
}
