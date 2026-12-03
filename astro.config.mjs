import { defineConfig } from 'astro/config';
export default defineConfig({
  site: 'https://nicholas-atptit.github.io',
  base: '/nicholas-atptit',
  output: 'static',
  trailingSlash: 'always',
  devToolbar: { enabled: false },
  build: { inlineStylesheets: 'never' },
});
