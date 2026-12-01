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
      <header className="sticky top-[var(--space-md)] z-[var(--z-sticky-nav)] px-[var(--gutter)]">
        <nav className="container flex items-center justify-between gap-6 rounded-[var(--radius-stock)] bg-cotton bg-[image:var(--tex-cotton)] px-6 py-3 shadow-[var(--edge-stock),var(--cast-stock)]">
          <Link href="/" className="font-display text-lg text-print">
            {t('brand')}
          </Link>
          <div className="flex items-center gap-6">
            <Link href="/pricing" className="text-sm text-muted hover:text-print">
              {t('pricing')}
            </Link>
            <Link href="/login" className="text-sm text-muted hover:text-print">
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
      <main className="flex-1">{children}</main>
      <footer className="border-t border-rule py-16 text-center">
        <p className="font-display text-2xl text-ink">{t('brand')}</p>
        <p className="mt-3 text-sm text-muted">{tMarketing('footer')}</p>
      </footer>
    </div>
  );
}
