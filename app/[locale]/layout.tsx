import type { Metadata, Viewport } from "next";
import { NextIntlClientProvider, hasLocale } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import "../globals.css";
import { QueryProvider } from "@/lib/query-provider";
import { ConfirmDialogProvider } from "@/components/confirm-dialog";

export const metadata: Metadata = {
  title: "Waypoint",
  description: "A personal operating system -- todos, calendar, and anything you're tracking.",
};

// interactive-widget=resizes-content: without it, the on-screen keyboard overlays
// content instead of shrinking the viewport -- BlockNote's own mobile-compatibility
// docs call this out explicitly for its editor (the Notes module).
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  interactiveWidget: "resizes-content",
};

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

const RTL_LOCALES = new Set(['ar']);

export default async function RootLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  // Required so static rendering (generateStaticParams above) and next-intl's
  // server APIs agree on the locale for this request -- see next-intl's App Router docs.
  setRequestLocale(locale);

  const messages = await getMessages();

  return (
    <html lang={locale} dir={RTL_LOCALES.has(locale) ? "rtl" : "ltr"} className="h-full antialiased">
      <head>
        <link rel="preconnect" href="https://api.fontshare.com" />
        <link href="https://api.fontshare.com/v2/css?f[]=general-sans@400,500,600&display=swap" rel="stylesheet" />
        <link href="https://fonts.googleapis.com/css2?family=Geist+Mono:wght@400&display=swap" rel="stylesheet" />
      </head>
      <body className="min-h-full flex flex-col bg-paper text-ink">
        <NextIntlClientProvider messages={messages}>
          <QueryProvider>
            <ConfirmDialogProvider>{children}</ConfirmDialogProvider>
          </QueryProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
