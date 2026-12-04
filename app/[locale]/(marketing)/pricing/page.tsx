import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { Badge, Card } from '@/components/ui';

export default function PricingPage() {
  const t = useTranslations('marketing.pricing');

  return (
    <div className="container py-[var(--section-gap-s)]">
      <div className="mx-auto max-w-2xl text-center">
        <h1 className="font-display text-4xl text-ink sm:text-5xl">{t('title')}</h1>
      </div>

      <Card className="mx-auto mt-[var(--space-2xl)] max-w-xl p-10">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="font-display text-3xl text-print">{t('planName')}</h2>
          <Badge tone="solid">{t('singlePlan')}</Badge>
        </div>
        <p className="lead mt-4 text-muted">{t('description')}</p>
        <Link
          href="/signup"
          className="mt-8 inline-flex min-h-12 items-center justify-center rounded-[var(--radius-stock)] bg-board px-6 text-sm font-medium text-board-type shadow-[var(--cast-stock)] [text-shadow:0_-0.75px_0_var(--color-ink)] transition-transform duration-[var(--dur-short)] ease-[var(--ease-out)] hover:-translate-y-px hover:shadow-[var(--cast-stock-lift)] active:translate-y-px"
        >
          {t('cta')}
        </Link>
        <p className="mt-4 text-sm text-muted">{t('checkoutDisclosure')}</p>
      </Card>
    </div>
  );
}
