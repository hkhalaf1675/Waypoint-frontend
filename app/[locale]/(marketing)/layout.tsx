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
      <header className="border-b border-line">
        <nav className="mx-auto flex max-w-5xl items-center justify-between px-6 py-5">
          <Link href="/" className="font-display text-xl italic text-ink">
            {t('brand')}
          </Link>
          <div className="flex items-center gap-7 font-mono text-xs uppercase tracking-[0.1em]">
            <Link href="/pricing" className="text-ink-soft hover:text-ink">
              {t('pricing')}
            </Link>
            <Link href="/login" className="text-ink-soft hover:text-ink">
              {t('login')}
            </Link>
            <Link
              href="/signup"
              className="rounded-sm bg-ink px-4 py-2 text-paper-raised normal-case tracking-normal hover:bg-rust"
            >
              {t('signup')}
            </Link>
            <LanguageSwitcher />
          </div>
        </nav>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="border-t border-line py-6 text-center font-mono text-xs uppercase tracking-[0.1em] text-ink-faint">
        {tMarketing('footer')}
      </footer>
    </div>
  );
}
