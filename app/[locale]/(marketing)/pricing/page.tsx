import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { Badge } from '@/components/ui';

export default function PricingPage() {
  const t = useTranslations('marketing.pricing');

  return (
    <div className="mx-auto max-w-xl px-6 py-24">
      <p className="font-mono text-xs uppercase tracking-[0.2em] text-rust">{t('eyebrow')}</p>
      <h1 className="mt-2 font-display text-4xl text-ink">{t('title')}</h1>

      <div className="mt-10 rounded-md border border-line bg-paper-raised p-8">
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-2xl italic text-ink">{t('planName')}</h2>
          <Badge>{t('singlePlan')}</Badge>
        </div>
        <p className="mt-3 text-ink-soft">{t('description')}</p>
        <Link
          href="/signup"
          className="mt-6 inline-block rounded-sm bg-ink px-5 py-2.5 text-sm font-medium text-paper-raised hover:bg-rust"
        >
          {t('cta')}
        </Link>
      </div>
    </div>
  );
}
