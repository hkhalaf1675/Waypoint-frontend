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

export default function LoginPage() {
  const t = useTranslations('auth');
  const tLogin = useTranslations('auth.login');
  const router = useRouter();
  const { login } = useAuthActions();
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const loginSchema = z.object({
    email: z.string().email(),
    password: z.string().min(1, t('passwordRequired')),
  });
  type LoginForm = z.infer<typeof loginSchema>;

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({ resolver: zodResolver(loginSchema) });

  async function onSubmit(values: LoginForm) {
    setServerError(null);
    try {
      await login(values.email, values.password);
      router.push('/todos');
    } catch (err) {
      setServerError(err instanceof ApiError ? err.message : t('somethingWrong'));
    }
  }

  return (
    <div className="flex min-h-[calc(100vh-10rem)] items-center justify-center px-6 py-16">
      <Card className="w-full max-w-sm p-8">
        <h1 className="font-display text-4xl text-ink">{tLogin('title')}</h1>
        <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-5">
          <div>
            <Label htmlFor="email">{t('email')}</Label>
            <Input id="email" type="email" autoComplete="email" aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? 'email-error' : undefined} className="mt-1.5" {...register('email')} />
            <FieldError id="email-error">{errors.email?.message}</FieldError>
          </div>
          <div>
            <Label htmlFor="password">{t('password')}</Label>
            <div className="mt-1.5 flex gap-2">
              <Input id="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" aria-invalid={Boolean(errors.password)} aria-describedby={errors.password ? 'password-error' : undefined} className="min-w-0 flex-1" {...register('password')} />
              <Button type="button" variant="ghost" className="min-h-11 px-3 text-sm" aria-pressed={showPassword} onClick={() => setShowPassword((visible) => !visible)}>{showPassword ? tLogin('hidePassword') : tLogin('showPassword')}</Button>
            </div>
            <FieldError id="password-error">{errors.password?.message}</FieldError>
          </div>
          <FieldError>{serverError}</FieldError>
          <Button type="submit" variant="accent" disabled={isSubmitting} className="w-full">
            {isSubmitting ? tLogin('submitting') : tLogin('submit')}
          </Button>
        </form>
        <p className="mt-6 text-sm text-muted">
          {tLogin('noAccount')}{' '}
          <Link href="/signup" className="text-print underline underline-offset-2 hover:text-accent-2">
            {tLogin('signupLink')}
          </Link>
        </p>
      </Card>
    </div>
  );
}
