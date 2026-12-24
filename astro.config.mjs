// @ts-check
import { defineConfig } from 'astro/config';
import svelte from '@astrojs/svelte';

// GitHub Pages project site: https://dhayanithi-545.github.io/TellAboutThis/
export default defineConfig({
  site: 'https://dhayanithi-545.github.io',
  base: '/TellAboutThis',
  trailingSlash: 'always',
  build: { format: 'directory' },
  integrations: [svelte()],
  vite: {
    build: { assetsInlineLimit: 0 },
  },
});
