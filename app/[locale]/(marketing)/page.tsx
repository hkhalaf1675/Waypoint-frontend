import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';

export default function HomePage() {
  const t = useTranslations('marketing.home');

  const entries = [
    { num: '01', title: t('entry01Title'), copy: t('entry01Copy') },
    { num: '02', title: t('entry02Title'), copy: t('entry02Copy') },
    { num: '03', title: t('entry03Title'), copy: t('entry03Copy') },
  ];

  return (
    <div>
      <div className="bg-ledger-grid bg-grain border-b border-line">
        <div className="mx-auto max-w-5xl px-6 py-28">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-rust">{t('eyebrow')}</p>
          <h1 className="mt-4 max-w-2xl font-display text-5xl leading-[1.1] text-ink sm:text-6xl">
            {t('titlePre')} <span className="italic text-rust">{t('titleAnd')}</span> {t('titlePost')}
          </h1>
          <p className="mt-6 max-w-lg text-lg text-ink-soft">{t('description')}</p>
          <div className="mt-10 flex flex-wrap gap-4">
            <Link
              href="/signup"
              className="rounded-sm bg-rust px-6 py-3 text-sm font-medium text-paper-raised hover:bg-rust-dark"
            >
              {t('getStarted')}
            </Link>
            <Link
              href="/pricing"
              className="rounded-sm border border-line-strong px-6 py-3 text-sm font-medium text-ink hover:border-ink"
            >
              {t('seePricing')}
            </Link>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-5xl px-6 py-20">
        <div className="grid gap-px overflow-hidden rounded-md border border-line bg-line sm:grid-cols-3">
          {entries.map((entry) => (
            <div key={entry.num} className="bg-paper-raised p-7">
              <span className="font-mono text-xs text-ink-faint">{entry.num}</span>
              <h2 className="mt-3 font-display text-2xl text-ink">{entry.title}</h2>
              <p className="mt-2 text-sm text-ink-soft">{entry.copy}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
