// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';

// DEPLOY TARGET:
// - Root user site (repo named `broccolism.github.io`):
//     site: 'https://broccolism.github.io'
//     (leave `base` unset)
// - Subpath project site (e.g. repo named `blog` -> https://broccolism.github.io/blog/):
//     site: 'https://broccolism.github.io'
//     base: '/blog'
export default defineConfig({
  site: 'https://broccolism.github.io',
  // base: '/blog',
  integrations: [mdx(), sitemap()],
  markdown: {
    shikiConfig: {
      themes: {
        light: 'github-light',
        dark: 'github-dark',
      },
      wrap: true,
    },
  },
});
