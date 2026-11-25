'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useRouter } from '@/i18n/navigation';
import { useAuthActions } from '@/lib/auth/use-session';
import { ApiError } from '@/lib/api-client';
import { Button, FieldError, Input, Label } from '@/components/ui';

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
    <div className="bg-ledger-grid bg-grain flex min-h-[calc(100vh-10rem)] items-center justify-center px-6 py-16">
      <div className="w-full max-w-sm rounded-md border border-line bg-paper-raised p-8">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-rust">{tSignup('eyebrow')}</p>
        <h1 className="mt-1 font-display text-3xl text-ink">{tSignup('title')}</h1>
        <form onSubmit={handleSubmit(onSubmit)} className="mt-7 space-y-5">
          <div>
            <Label htmlFor="email">{t('email')}</Label>
            <Input id="email" type="email" className="mt-1.5" {...register('email')} />
            <FieldError>{errors.email?.message}</FieldError>
          </div>
          <div>
            <Label htmlFor="password">{t('password')}</Label>
            <Input id="password" type="password" className="mt-1.5" {...register('password')} />
            <FieldError>{errors.password?.message}</FieldError>
          </div>
          <FieldError>{serverError}</FieldError>
          <Button type="submit" variant="accent" disabled={isSubmitting} className="w-full">
            {isSubmitting ? tSignup('submitting') : tSignup('submit')}
          </Button>
        </form>
        <p className="mt-6 text-sm text-ink-soft">
          {tSignup('haveAccount')}{' '}
          <Link href="/login" className="text-ink underline underline-offset-2 hover:text-rust">
            {tSignup('loginLink')}
          </Link>
        </p>
      </div>
    </div>
  );
}
