import { useTranslations } from 'next-intl';
import Image from 'next/image';
import { Link } from '@/i18n/navigation';

const BTN_INK =
  'rounded-[var(--radius-stock)] bg-board px-6 py-3 text-sm text-board-type shadow-[var(--cast-stock)] [text-shadow:0_-0.75px_0_var(--color-ink)] transition-transform duration-[var(--dur-short)] hover:-translate-y-px';
const BTN_CARD =
  'rounded-[var(--radius-stock)] bg-cotton bg-[image:var(--tex-cotton)] px-6 py-3 text-sm text-print shadow-[var(--edge-stock),var(--cast-stock)] [text-shadow:0.5px_0.75px_0_var(--color-cotton)] transition-transform duration-[var(--dur-short)] hover:-translate-y-px';

export default function HomePage() {
  const t = useTranslations('marketing.home');

  const entries = [
    { num: '01', title: t('entry01Title'), copy: t('entry01Copy'), image: '/hallmark/capture-todos.png', alt: t('todosPreviewAlt') },
    { num: '02', title: t('entry02Title'), copy: t('entry02Copy'), image: '/hallmark/capture-calendar.png', alt: t('calendarPreviewAlt') },
    { num: '03', title: t('entry03Title'), copy: t('entry03Copy'), image: '/hallmark/capture-ledger.png', alt: t('ledgerPreviewAlt') },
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
        <div className="hero-art relative lg:col-span-5">
          <Image
            src="/hallmark/capture-ledger.png"
            alt={t('ledgerPreviewAlt')}
            width={1200}
            height={900}
            sizes="(min-width: 1024px) 42vw, 100vw"
            className="hero-image aspect-[4/3] w-full rounded-[var(--radius-card)] object-cover object-top outline outline-1 -outline-offset-1 outline-[color-mix(in_oklab,var(--color-ink)_8%,transparent)] shadow-[var(--cast-stock-lift)] transition-transform duration-500 ease-[var(--ease-out)] hover:scale-[1.01]"
          />
          <Image
            src="/hallmark/capture-todos.png"
            alt={t('todosPreviewAlt')}
            width={1200}
            height={900}
            sizes="(min-width: 640px) 20vw, 0px"
            className="hero-art-secondary absolute -bottom-8 -left-8 hidden aspect-[4/3] w-2/5 rounded-[var(--radius-card)] object-cover object-top outline outline-1 -outline-offset-1 outline-[color-mix(in_oklab,var(--color-ink)_8%,transparent)] shadow-[var(--cast-stock-lift)] sm:block"
          />
        </div>
      </section>

      <section className="container divide-y divide-rule border-t border-rule py-[var(--section-gap-s)]">
        {entries.map((entry) => (
          <div key={entry.num} className="marketing-row grid gap-4 py-10 lg:grid-cols-12 lg:items-center">
            <h2 className="text-title lg:col-span-4">{entry.title}</h2>
            <div className="lg:col-span-7 lg:col-start-6">
              <p className="text-muted">{entry.copy}</p>
              <a href={entry.image} target="_blank" rel="noreferrer" className="mt-3 inline-flex min-h-10 items-center text-sm text-print underline underline-offset-4 hover:text-accent-2">
                {t('viewPreview', { feature: entry.title })}
              </a>
            </div>
            <Image src={entry.image} alt={entry.alt} width={1200} height={900} className="mt-2 aspect-[4/3] w-full rounded-[var(--radius-card)] object-cover object-top shadow-[var(--cast-stock)] lg:col-span-8 lg:col-start-5" />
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
