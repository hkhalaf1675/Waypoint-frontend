import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { Badge, buttonClassName, Card } from '@/components/ui';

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
          className={buttonClassName('primary', 'mt-8 px-5')}
        >
          {t('cta')}
        </Link>
        <p className="mt-4 text-sm text-muted">{t('checkoutDisclosure')}</p>
      </Card>
    </div>
  );
}
