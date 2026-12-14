import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { LanguageSwitcher } from '@/components/language-switcher';

// Statically generated, no auth check, never calls the authenticated API --
// structurally incapable of leaking anything auth-gated (architecture doc §13).
export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  const t = useTranslations('nav');
  const tMarketing = useTranslations('marketing');

  return (
    <div className="flex min-h-full flex-col">
      <a href="#marketing-content" className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-[var(--z-tooltip)] focus:rounded-[var(--radius-input)] focus:bg-cotton focus:px-4 focus:py-2 focus:text-print focus:shadow-[var(--cast-stock)]">
        {t('skipToContent')}
      </a>
      <header className="sticky top-[var(--space-md)] z-[var(--z-sticky-nav)] px-[var(--gutter)]">
          <nav aria-label={t('marketingNavigation')} className="container flex flex-wrap items-center justify-between gap-x-6 gap-y-2 rounded-[var(--radius-stock)] border border-rule bg-cotton px-4 py-3 shadow-[var(--edge-stock),var(--cast-stock)] sm:px-6">
          <Link href="/" className="group/brand flex items-center gap-2.5 font-display text-lg text-print">
            <span aria-hidden="true" className="brand-mark"><span /></span>
            {t('brand')}
          </Link>
          <div className="flex flex-wrap items-center gap-3 sm:gap-6">
            <Link href="/pricing" className="marketing-nav-link text-sm text-muted">
              {t('pricing')}
            </Link>
            <Link href="/login" className="marketing-nav-link text-sm text-muted">
              {t('login')}
            </Link>
            <Link
              href="/signup"
              className="rounded-[var(--radius-pill)] bg-board px-4 py-2 text-sm text-board-type transition-transform duration-[var(--dur-short)] hover:-translate-y-px"
            >
              {t('signup')}
            </Link>
            <LanguageSwitcher />
          </div>
        </nav>
      </header>
      <main id="marketing-content" className="flex-1">{children}</main>
      <footer className="border-t border-rule py-16 text-center">
        <p className="font-display text-2xl text-ink">{t('brand')}</p>
        <p className="mt-3 text-sm text-muted">{tMarketing('footer')}</p>
      </footer>
    </div>
  );
}
