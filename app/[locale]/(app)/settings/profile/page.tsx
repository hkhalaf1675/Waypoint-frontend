'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api-client';
import { useSession } from '@/lib/auth/use-session';
import { Button, Input, Label, PageHeader } from '@/components/ui';

export default function ProfilePage() {
  const t = useTranslations('profile');
  const { user } = useSession();
  const queryClient = useQueryClient();
  const [displayName, setDisplayName] = useState(user?.displayName ?? '');

  const updateProfile = useMutation({
    mutationFn: () => apiFetch('/users/me', { method: 'PATCH', body: { displayName } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['me'] }),
  });

  return (
    <div className="max-w-md">
      <PageHeader title={t('title')} description={user?.email ?? undefined} />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          updateProfile.mutate();
        }}
        className="mt-6 space-y-4"
      >
        <div>
          <Label htmlFor="displayName">{t('displayName')}</Label>
          <Input
            id="displayName"
            autoComplete="name"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="mt-1.5"
          />
        </div>
        <Button type="submit" variant="accent" disabled={updateProfile.isPending}>
          {t('save')}
        </Button>
        {updateProfile.isSuccess && <p className="text-sm text-success" role="status" aria-live="polite">{t('saved')}</p>}
        {updateProfile.isError && <p className="text-sm text-error" role="alert">{t('saveError')}</p>}
      </form>
    </div>
  );
}
