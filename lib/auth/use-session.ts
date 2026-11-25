'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../api-client';
import { setAccessToken } from './token-store';
import type { User } from '../api-types';

export function useSession() {
  const query = useQuery<User | null>({
    queryKey: ['me'],
    queryFn: () => apiFetch<User>('/users/me').catch(() => null),
    retry: false,
  });
  return { user: query.data ?? null, isLoading: query.isLoading };
}

export function useAuthActions() {
  const queryClient = useQueryClient();

  async function signup(email: string, password: string) {
    const res = await apiFetch<{ accessToken: string; user: User }>('/auth/signup', {
      method: 'POST',
      body: { email, password },
      skipAuthRetry: true,
    });
    setAccessToken(res.accessToken);
    await queryClient.invalidateQueries({ queryKey: ['me'] });
  }

  async function login(email: string, password: string) {
    const res = await apiFetch<{ accessToken: string; user: User }>('/auth/login', {
      method: 'POST',
      body: { email, password },
      skipAuthRetry: true,
    });
    setAccessToken(res.accessToken);
    await queryClient.invalidateQueries({ queryKey: ['me'] });
  }

  async function logout() {
    await apiFetch('/auth/logout', { method: 'POST', skipAuthRetry: true }).catch(() => {});
    setAccessToken(null);
    queryClient.setQueryData(['me'], null);
  }

  return { signup, login, logout };
}
