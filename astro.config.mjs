import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  site: 'https://neochoice.tw',
  output: 'static',
  adapter: cloudflare({ imageService: 'compile' }),
  session: false,
  integrations: [sitemap()],
  vite: { plugins: [tailwindcss()] },
});
