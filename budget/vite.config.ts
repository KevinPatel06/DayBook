import fs from 'node:fs';
import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

const OUT = path.resolve(__dirname, '../assets/budget');

/** Puts the script and styles inside index.html, so the app ships and opens one local file. */
function oneFile(): Plugin {
  return {
    name: 'one-file',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const html = bundle['index.html'];
      if (html?.type !== 'asset') throw new Error('No index.html in the build');
      let page = String(html.source);
      for (const [name, file] of Object.entries(bundle)) {
        if (name === 'index.html') continue;
        if (file.type === 'chunk') {
          const tag = new RegExp(`<script[^>]*src="[^"]*${path.basename(name)}"[^>]*></script>`);
          if (!tag.test(page)) throw new Error(`Script ${name} is not on the page`);
          const code = file.code.replace(/<\/script/g, '<\\/script').replace(/<!--/g, '<\\!--');
          page = page.replace(tag, '').replace('</body>', () => `<script>${code}</script>\n  </body>`);
        } else if (name.endsWith('.css')) {
          const tag = new RegExp(`<link[^>]*href="[^"]*${path.basename(name)}"[^>]*>`);
          if (!tag.test(page)) throw new Error(`Styles ${name} are not on the page`);
          page = page.replace(tag, () => `<style>${String(file.source)}</style>`);
        } else {
          throw new Error(`${name} would be left outside the page`);
        }
        delete bundle[name];
      }
      html.source = page;
    },
  };
}

export default defineConfig({
  base: './',
  resolve: { alias: { '@': path.resolve(__dirname, 'src'), '@shared': path.resolve(__dirname, 'shared') } },
  plugins: [
    react(),
    // Only the Latin letters of each font; the rest would triple the file.
    {
      name: 'latin-only',
      enforce: 'pre',
      transform(code, id) {
        if (!id.includes('@fontsource-variable') || !id.endsWith('.css')) return null;
        return code.split(/(?=@font-face)/).filter((block) => block.includes('-latin-wght-normal.woff2')).join('\n');
      },
      buildStart() {
        fs.mkdirSync(OUT, { recursive: true });
      },
    },
    oneFile(),
  ],
  build: {
    outDir: OUT,
    emptyOutDir: true,
    assetsInlineLimit: 10_000_000,
    cssCodeSplit: false,
    modulePreload: false,
    chunkSizeWarningLimit: 3000,
    rollupOptions: { output: { inlineDynamicImports: true, format: 'iife' } },
  },
});
