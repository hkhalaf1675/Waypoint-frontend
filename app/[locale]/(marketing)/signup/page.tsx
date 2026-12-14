'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useRouter } from '@/i18n/navigation';
import { useAuthActions } from '@/lib/auth/use-session';
import { ApiError } from '@/lib/api-client';
import { Button, Card, FieldError, Input, Label } from '@/components/ui';

export default function SignupPage() {
  const t = useTranslations('auth');
  const tSignup = useTranslations('auth.signup');
  const router = useRouter();
  const { signup } = useAuthActions();
  const [serverError, setServerError] = useState<string | null>(null);

  const signupSchema = z.object({
    email: z.string().email(),
    password: z.string().min(8, t('atLeast8')),
  });
  type SignupForm = z.infer<typeof signupSchema>;

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignupForm>({ resolver: zodResolver(signupSchema) });

  async function onSubmit(values: SignupForm) {
    setServerError(null);
    try {
      await signup(values.email, values.password);
      router.push('/todos');
    } catch (err) {
      setServerError(err instanceof ApiError ? err.message : t('somethingWrong'));
    }
  }

  return (
    <div className="flex min-h-[calc(100vh-10rem)] items-center justify-center px-6 py-16">
      <Card className="w-full max-w-sm p-8">
        <h1 className="font-display text-4xl text-print">{tSignup('title')}</h1>
        <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-5">
          <div>
            <Label htmlFor="email">{t('email')}</Label>
            <Input id="email" type="email" autoComplete="email" aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? 'email-error' : undefined} className="mt-1.5" {...register('email')} />
            <FieldError id="email-error">{errors.email?.message}</FieldError>
          </div>
          <div>
            <Label htmlFor="password">{t('password')}</Label>
            <Input id="password" type="password" autoComplete="new-password" aria-invalid={Boolean(errors.password)} aria-describedby={errors.password ? 'password-error' : undefined} className="mt-1.5" {...register('password')} />
            <p className="mt-1.5 text-xs text-muted">{tSignup('passwordHint')}</p>
            <FieldError id="password-error">{errors.password?.message}</FieldError>
          </div>
          <FieldError>{serverError}</FieldError>
          <Button type="submit" variant="accent" disabled={isSubmitting} className="w-full">
            {isSubmitting ? tSignup('submitting') : tSignup('submit')}
          </Button>
        </form>
        <p className="mt-6 text-sm text-muted">
          {tSignup('haveAccount')}{' '}
          <Link href="/login" className="text-print underline underline-offset-2 hover:text-accent-2">
            {tSignup('loginLink')}
          </Link>
        </p>
      </Card>
    </div>
  );
}
