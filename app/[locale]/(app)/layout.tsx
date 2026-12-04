'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { Link, usePathname, useRouter } from '@/i18n/navigation';
import { useAuthActions, useSession } from '@/lib/auth/use-session';
import { LanguageSwitcher } from '@/components/language-switcher';

const PRIMARY_NAV = [
  { href: '/todos', key: 'todos', icon: 'todos' },
  { href: '/calendar', key: 'calendar', icon: 'calendar' },
  { href: '/notes', key: 'notes', icon: 'notes' },
] as const;
const WORKSPACE_NAV = [{ href: '/sections', key: 'sections', icon: 'sections' }] as const;

function NavIcon({ kind }: { kind: (typeof PRIMARY_NAV)[number]['icon'] | (typeof WORKSPACE_NAV)[number]['icon'] }) {
  const paths = {
    todos: <><rect x="3" y="3" width="18" height="18" rx="4" /><path d="m7 12 3 3 7-7" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
    notes: <><path d="M6 3h9l4 4v14H6z" /><path d="M14 3v5h5M9 12h7M9 16h7" /></>,
    sections: <><rect x="3" y="3" width="8" height="8" rx="1.5" /><rect x="13" y="3" width="8" height="8" rx="1.5" /><rect x="3" y="13" width="8" height="8" rx="1.5" /><rect x="13" y="13" width="8" height="8" rx="1.5" /></>,
  };
  return <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">{paths[kind]}</svg>;
}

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
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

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
    <div className="flex min-h-screen flex-col md:h-screen md:flex-row">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-[var(--z-tooltip)] focus:rounded-[var(--radius-input)] focus:bg-cotton focus:px-4 focus:py-2 focus:text-print focus:shadow-[var(--cast-stock)]">
        {t('skipToContent')}
      </a>
      <aside className={`flex shrink-0 flex-col border-b border-rule bg-paper-2 px-4 py-4 transition-[width] md:border-b-0 md:border-r md:px-5 md:py-6 rtl:md:border-r-0 rtl:md:border-l ${sidebarCollapsed ? 'md:w-20' : 'md:w-60'}`}>
        <div className="flex items-center justify-between gap-2">
          <Link href="/todos" className={`font-display text-xl text-ink ${sidebarCollapsed ? 'md:sr-only' : ''}`}>
            {t('brand')}
          </Link>
          <button type="button" onClick={() => setSidebarCollapsed((value) => !value)} aria-expanded={!sidebarCollapsed} aria-label={sidebarCollapsed ? t('expandSidebar') : t('collapseSidebar')} title={sidebarCollapsed ? t('expandSidebar') : t('collapseSidebar')} className="hidden min-h-10 min-w-10 items-center justify-center rounded-[var(--radius-input)] text-muted hover:bg-paper-3 hover:text-ink focus-visible:outline-2 focus-visible:outline-focus md:inline-flex">
            <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d={sidebarCollapsed ? 'm7 4 6 6-6 6' : 'm13 4-6 6 6 6'} /></svg>
          </button>
        </div>
        <nav aria-label={t('mainNavigation')} className="mt-3 flex gap-1 overflow-x-auto md:mt-8 md:flex-col md:overflow-visible">
          {PRIMARY_NAV.map((item) => <NavItem key={item.href} item={item} active={pathname.startsWith(item.href)} collapsed={sidebarCollapsed} label={t(item.key)} />)}
        </nav>
        <div className="mt-3 md:mt-6">
          <p className={`mb-1 px-3 text-xs font-medium uppercase tracking-wide text-muted ${sidebarCollapsed ? 'md:sr-only' : ''}`}>{t('workspace')}</p>
          <nav aria-label={t('workspace')} className="flex gap-1 overflow-x-auto md:flex-col md:overflow-visible">
            {WORKSPACE_NAV.map((item) => <NavItem key={item.href} item={item} active={pathname.startsWith(item.href)} collapsed={sidebarCollapsed} label={t(item.key)} />)}
          </nav>
        </div>
        <div className={`mt-2 flex items-center justify-between gap-2 border-t border-rule pt-2 md:mt-auto md:block md:space-y-3 md:pt-4 ${sidebarCollapsed ? 'md:items-center' : ''}`}>
          <LanguageSwitcher className="md:mb-3" />
          <details className="relative md:hidden">
            <summary className="min-h-10 cursor-pointer list-none rounded-[var(--radius-input)] px-3 py-2 text-sm text-muted hover:bg-paper-3 hover:text-ink focus-visible:outline-2 focus-visible:outline-focus">
              {t('account')}
            </summary>
            <div className="absolute end-0 bottom-full z-[var(--z-dropdown)] mb-2 min-w-36 rounded-[var(--radius-input)] border border-rule bg-paper px-2 py-2 shadow-[var(--cast-stock)]">
              <Link href="/settings/profile" className="block rounded-[var(--radius-input)] px-3 py-2 text-sm text-muted hover:bg-paper-2 hover:text-ink">{t('profile')}</Link>
              <Link href="/settings/billing" className="block rounded-[var(--radius-input)] px-3 py-2 text-sm text-muted hover:bg-paper-2 hover:text-ink">{t('billing')}</Link>
              <button onClick={() => logout().then(() => router.push('/login'))} className="block w-full rounded-[var(--radius-input)] px-3 py-2 text-start text-sm text-muted hover:bg-paper-2 hover:text-accent-2">{t('logout')}</button>
            </div>
          </details>
          <div className="hidden md:block md:space-y-1">
            <p className={`mb-1 px-3 text-xs font-medium uppercase tracking-wide text-muted ${sidebarCollapsed ? 'md:sr-only' : ''}`}>{t('account')}</p>
            <Link
              href="/settings/profile"
              aria-current={pathname.startsWith('/settings/profile') ? 'page' : undefined}
              title={sidebarCollapsed ? t('profile') : undefined}
              className={`block rounded-[var(--radius-input)] px-3 py-2 text-sm text-muted hover:bg-paper-3 hover:text-ink ${sidebarCollapsed ? 'md:px-2 md:text-center' : ''}`}
            >
              {sidebarCollapsed ? <span className="md:sr-only">{t('profile')}</span> : t('profile')}
              {sidebarCollapsed && <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" className="mx-auto hidden md:block"><circle cx="10" cy="6.5" r="3"/><path d="M4 17a6 6 0 0 1 12 0"/></svg>}
            </Link>
            <Link
              href="/settings/billing"
              aria-current={pathname.startsWith('/settings/billing') ? 'page' : undefined}
              title={sidebarCollapsed ? t('billing') : undefined}
              className={`block rounded-[var(--radius-input)] px-3 py-2 text-sm text-muted hover:bg-paper-3 hover:text-ink ${sidebarCollapsed ? 'md:px-2 md:text-center' : ''}`}
            >
              {sidebarCollapsed ? <span className="md:sr-only">{t('billing')}</span> : t('billing')}
              {sidebarCollapsed && <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" className="mx-auto hidden md:block"><rect x="2.5" y="4" width="15" height="12" rx="2"/><path d="M3 8h14M6 13h3"/></svg>}
            </Link>
          </div>
          <button
            onClick={() => logout().then(() => router.push('/login'))}
            aria-label={sidebarCollapsed ? t('logout') : undefined}
            title={sidebarCollapsed ? t('logout') : undefined}
            className={`hidden w-full rounded-[var(--radius-input)] px-3 py-2 text-start text-sm text-muted hover:bg-paper-3 hover:text-accent-2 md:block ${sidebarCollapsed ? 'md:px-2 md:text-center' : ''}`}
          >
            {sidebarCollapsed ? <><span className="md:sr-only">{t('logout')}</span><svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" className="mx-auto hidden md:block"><path d="M8 4H4v12h4M11 7l4 3-4 3M6 10h9"/></svg></> : t('logout')}
          </button>
        </div>
      </aside>
      <main id="main-content" className="min-w-0 flex-1 overflow-y-auto p-4 md:p-10">{children}</main>
    </div>
  );
}

function NavItem({ item, active, collapsed, label }: {
  item: { href: string; key: string; icon: 'todos' | 'calendar' | 'notes' | 'sections' };
  active: boolean;
  collapsed: boolean;
  label: string;
}) {
  return (
    <Link href={item.href} aria-current={active ? 'page' : undefined} aria-label={collapsed ? label : undefined} title={collapsed ? label : undefined} className={`group flex shrink-0 items-center gap-2 rounded-[var(--radius-input)] px-3 py-2 text-sm transition-colors duration-[var(--dur-short)] focus-visible:outline-2 focus-visible:outline-focus md:gap-3 ${collapsed ? 'md:justify-center md:px-2' : ''} ${active ? 'bg-board text-board-type' : 'text-muted hover:bg-paper-3 hover:text-ink'}`}>
      <NavIcon kind={item.icon} />
      <span className={collapsed ? 'md:sr-only' : ''}>{label}</span>
    </Link>
  );
}
