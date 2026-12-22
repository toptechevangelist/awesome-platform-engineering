// @ts-check

import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

const site = process.env.SITE_URL || 'https://awesome-platform-engineering.pages.dev';

export default defineConfig({
  site,
  redirects: {
    '/list': '/resources',
    '/sections': '/categories',
  },
  vite: {
    plugins: [tailwindcss()],
  },
  integrations: [sitemap()],
});
