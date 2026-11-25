import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin();

const nextConfig: NextConfig = {
  // Cache Components (static shells, instant navigation, "use cache") is a
  // performance feature for routes that benefit from a static/cached shell. The
  // (app) route group here is deliberately an entirely client-rendered, per-user SPA
  // with no server-side session to key a shell on (architecture doc §13 -- auth state
  // lives only in a client-side module variable), so there's no shell to produce, and
  // the feature's build-time validation (instant navigation, dynamic-param static
  // shells) actively fights that shape for no benefit at this stage. Left off for
  // Phase 1; worth revisiting for the (marketing) route group specifically later.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default withNextIntl(nextConfig);
