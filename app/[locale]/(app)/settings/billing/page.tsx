'use client';

import { useTranslations } from 'next-intl';
import { useMutation, useQuery } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api-client';
import type { Subscription } from '@/lib/api-types';
import { Badge, Button, Card, Feedback, PageHeader } from '@/components/ui';
import { LtrDate } from '@/components/ltr-date';

export default function BillingPage() {
  const t = useTranslations('billing');

  const { data: subscription, isLoading, isError } = useQuery<Subscription | null>({
    queryKey: ['billing', 'subscription'],
    queryFn: async () => (await apiFetch<Subscription | null>('/billing/subscription')) ?? null,
  });

  const checkout = useMutation({
    mutationFn: () => apiFetch<{ url: string | null }>('/billing/checkout-session', { method: 'POST' }),
    onSuccess: (res) => {
      if (res.url) window.location.href = res.url;
    },
  });

  const portal = useMutation({
    mutationFn: () => apiFetch<{ url: string | null }>('/billing/portal-session'),
    onSuccess: (res) => {
      if (res.url) window.location.href = res.url;
    },
  });

  return (
    <div className="max-w-md">
      <PageHeader title={t('title')} />

      {isLoading ? (
        <p className="mt-6 text-sm text-muted">{t('loading')}</p>
      ) : isError ? (
        <Feedback tone="error" className="mt-6">{t('loadError')}</Feedback>
      ) : subscription ? (
        <Card className="mt-6 p-6">
          <div className="flex items-center justify-between">
            <p className="font-display text-xl text-ink">{subscription.plan}</p>
            <Badge tone={subscription.status === 'active' ? 'success' : 'warning'}>
              {t(`status_${subscription.status}`)}
            </Badge>
          </div>
          {subscription.currentPeriodEnd && (
            <p className="mt-2 font-outlier text-xs text-muted">
              {t('renews')}{' '}
              <LtrDate
                value={new Date(subscription.currentPeriodEnd)}
                options={{ year: 'numeric', month: '2-digit', day: '2-digit' }}
              />
            </p>
          )}
          <Button variant="outline" className="mt-6" disabled={portal.isPending} aria-busy={portal.isPending} onClick={() => portal.mutate()}>
            {portal.isPending ? t('loading') : t('manage')}
          </Button>
          <p className="mt-3 text-sm text-muted">{t('portalDisclosure')}</p>
          {portal.isError && <Feedback tone="error" className="mt-3">{t('portalError')}</Feedback>}
        </Card>
      ) : (
        <Card className="mt-6 p-6">
          <p className="text-muted">{t('noSubscription')}</p>
          <p className="mt-2 text-sm text-muted">{t('checkoutDisclosure')}</p>
          <Button
            variant="accent"
            className="mt-5"
            disabled={checkout.isPending}
            aria-busy={checkout.isPending}
            onClick={() => checkout.mutate()}
          >
            {checkout.isPending ? t('loading') : t('subscribe')}
          </Button>
          {checkout.isError && <Feedback tone="error" className="mt-3">{t('checkoutError')}</Feedback>}
        </Card>
      )}
    </div>
  );
}
