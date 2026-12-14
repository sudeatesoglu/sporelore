import { defineConfig } from 'vite';

export default defineConfig({
  // Relative addresses, so the page works at any path: a GitHub Pages site
  // lives under /<repository>/, and people may rename their copy.
  base: './',
  build: {
    rolldownOptions: { input: ['index.html', 'species.html'] },
  },
});
