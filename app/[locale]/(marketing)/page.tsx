import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';

const BTN_INK =
  'rounded-[var(--radius-stock)] bg-board px-6 py-3 text-sm text-board-type shadow-[var(--cast-stock)] [text-shadow:0_-0.75px_0_var(--color-ink)] transition-transform duration-[var(--dur-short)] hover:-translate-y-px';
const BTN_CARD =
  'rounded-[var(--radius-stock)] bg-cotton bg-[image:var(--tex-cotton)] px-6 py-3 text-sm text-print shadow-[var(--edge-stock),var(--cast-stock)] [text-shadow:0.5px_0.75px_0_var(--color-cotton)] transition-transform duration-[var(--dur-short)] hover:-translate-y-px';

export default function HomePage() {
  const t = useTranslations('marketing.home');

  const entries = [
    { num: '01', title: t('entry01Title'), copy: t('entry01Copy') },
    { num: '02', title: t('entry02Title'), copy: t('entry02Copy') },
    { num: '03', title: t('entry03Title'), copy: t('entry03Copy') },
  ];

  return (
    <div>
      <section className="container grid gap-[var(--space-2xl)] py-14 lg:grid-cols-12 lg:items-center lg:py-20">
        <div className="lg:col-span-7">
          <h1 className="text-display-s max-w-2xl">
            {t('titlePre')} {t('titleAnd')} {t('titlePost')}
          </h1>
          <p className="lead mt-5 max-w-lg text-muted">{t('description')}</p>
          <div className="mt-8 flex flex-wrap gap-4">
            <Link href="/signup" className={BTN_INK}>
              {t('getStarted')}
            </Link>
            <Link href="/pricing" className={BTN_CARD}>
              {t('seePricing')}
            </Link>
          </div>
        </div>
        <div className="relative lg:col-span-5">
          <img
            src="/hallmark/capture-ledger.png"
            alt=""
            className="aspect-[4/3] w-full rounded-[var(--radius-card)] object-cover object-top outline outline-1 -outline-offset-1 outline-[color-mix(in_oklab,var(--color-ink)_8%,transparent)] shadow-[var(--cast-stock-lift)]"
          />
          <img
            src="/hallmark/capture-todos.png"
            alt=""
            className="absolute -bottom-8 -left-8 hidden aspect-[4/3] w-2/5 rounded-[var(--radius-card)] object-cover object-top outline outline-1 -outline-offset-1 outline-[color-mix(in_oklab,var(--color-ink)_8%,transparent)] shadow-[var(--cast-stock-lift)] sm:block"
          />
        </div>
      </section>

      <section className="container divide-y divide-rule border-t border-rule py-[var(--section-gap-s)]">
        {entries.map((entry) => (
          <div key={entry.num} className="grid gap-4 py-10 lg:grid-cols-12 lg:items-baseline">
            <h2 className="text-title lg:col-span-4">{entry.title}</h2>
            <p className="text-muted lg:col-span-7 lg:col-start-6">{entry.copy}</p>
          </div>
        ))}
      </section>

      <section className="border-t border-rule bg-paper-2 py-[var(--section-gap-s)]">
        <div className="container flex flex-wrap items-center justify-between gap-6">
          <p className="text-section max-w-md text-ink">
            {t('titlePre')} {t('titleAnd')} {t('titlePost')}
          </p>
          <Link href="/signup" className={BTN_INK}>
            {t('getStarted')}
          </Link>
        </div>
      </section>
    </div>
  );
}
