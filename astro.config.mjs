// @ts-check

import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';

const site = process.env.SITE_URL || 'https://awesome-platform-engineering.pages.dev';

export default defineConfig({
  site,
  vite: {
    plugins: [tailwindcss()],
  },
});
