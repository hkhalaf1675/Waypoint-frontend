import { createNavigation } from 'next-intl/navigation';
import { routing } from './routing';

// Locale-aware wrappers -- every page imports Link/useRouter/usePathname from here
// instead of 'next/link'/'next/navigation', so a plain href like '/todos' is
// automatically prefixed with the current locale (e.g. '/ar/todos').
export const { Link, redirect, usePathname, useRouter, getPathname } = createNavigation(routing);
