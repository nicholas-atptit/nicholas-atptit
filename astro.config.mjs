import { defineConfig } from 'astro/config';
export default defineConfig({
  site: 'https://nicholas-atptit.github.io',
  base: '/nicholas-atptit',
  output: 'static',
  trailingSlash: 'always',
  i18n: {
    locales: ['en', 'vi'],
    defaultLocale: 'en',
    routing: { prefixDefaultLocale: false },
  },
  devToolbar: { enabled: false },
  build: { inlineStylesheets: 'never' },
});
