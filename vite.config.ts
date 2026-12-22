import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function gasRuntimeJsonPlugin(): Plugin {
  const UI_VIRTUAL_ID = '\0gas-runtime:ui';
  const SEED_VIRTUAL_PREFIX = '\0gas-runtime:seed:';
  const seedShapes = new Map<string, string>();

  return {
    name: 'gas-runtime-data',
    enforce: 'pre',
    resolveId(source, importer) {
      if (!importer) return null;
      const resolved = path.resolve(path.dirname(importer), source).replace(/\\/g, '/');
      if (resolved.endsWith('/src/constants/ui.json')) {
        return UI_VIRTUAL_ID;
      }
      const seedMatch = resolved.match(/\/src\/seed\/([^/]+)\.json$/);
      if (seedMatch) {
        const key = seedMatch[1];
        if (!seedShapes.has(key)) {
          try {
            const parsed = JSON.parse(fs.readFileSync(resolved, 'utf8'));
            if (Array.isArray(parsed)) {
              seedShapes.set(key, '[]');
            } else if (parsed && typeof parsed === 'object') {
              const objShape: Record<string, unknown> = {};
              for (const [k, v] of Object.entries(parsed)) {
                objShape[k] = Array.isArray(v) ? [] : typeof v === 'number' ? 0 : typeof v === 'boolean' ? false : '';
              }
              seedShapes.set(key, JSON.stringify(objShape));
            } else {
              seedShapes.set(key, 'null');
            }
          } catch {
            seedShapes.set(key, '[]');
          }
        }
        return `${SEED_VIRTUAL_PREFIX}${key}`;
      }
      return null;
    },
    load(id) {
      if (id === UI_VIRTUAL_ID) {
        return `export default (function () {
  if (typeof window !== 'undefined' && window.__GAS_CONSTANTS__) return window.__GAS_CONSTANTS__;
  var el = typeof document !== 'undefined' ? document.getElementById('gas-constants') : null;
  var parsed = el && el.textContent ? JSON.parse(el.textContent) : {};
  if (typeof window !== 'undefined') window.__GAS_CONSTANTS__ = parsed;
  return parsed;
})();`;
      }
      if (id.startsWith(SEED_VIRTUAL_PREFIX)) {
        const key = id.slice(SEED_VIRTUAL_PREFIX.length);
        const fallbackLiteral = seedShapes.get(key) || '[]';
        return `export default (function () {
  if (typeof window !== 'undefined' && !window.__GAS_SEED__) {
    var el = typeof document !== 'undefined' ? document.getElementById('gas-seed') : null;
    window.__GAS_SEED__ = el && el.textContent ? JSON.parse(el.textContent) : {};
  }
  var s = (typeof window !== 'undefined' && window.__GAS_SEED__) ? window.__GAS_SEED__ : {};
  return s[${JSON.stringify(key)}] !== undefined ? s[${JSON.stringify(key)}] : ${fallbackLiteral};
})();`;
      }
      return null;
    },
  };
}

export default defineConfig(({ mode }) => {
  const isGasPublic = mode === 'gas-public';
  const isGasAdmin = mode === 'gas-admin';
  const isGas = isGasPublic || isGasAdmin || mode === 'gas';
  const gasEntry = isGasPublic
    ? path.resolve(__dirname, 'src/entries/public.main.tsx')
    : isGasAdmin
      ? path.resolve(__dirname, 'src/entries/admin.main.tsx')
      : undefined;
  const gasOutDir = isGasPublic ? 'dist-gas-public' : isGasAdmin ? 'dist-gas-admin' : 'dist-gas';

  return {
    plugins: [
      ...(isGas ? [gasRuntimeJsonPlugin()] : []),
      react(),
      tailwindcss(),
    ],
    build: isGas
      ? {
          outDir: gasOutDir,
          cssCodeSplit: false,
          rollupOptions: {
            ...(gasEntry ? { input: gasEntry } : {}),
            output: {
              format: 'iife',
              inlineDynamicImports: true,
              entryFileNames: 'assets/app.js',
              assetFileNames: 'assets/app[extname]',
            },
          },
        }
      : {
          rollupOptions: {
            output: {
              manualChunks(id) {
                if (id.includes('node_modules')) {
                  if (id.includes('react-router') || id.includes('react-dom') || id.includes('/react/')) {
                    return 'vendor-react';
                  }
                  if (id.includes('lucide-react')) {
                    return 'vendor-icons';
                  }
                  if (id.includes('react-hook-form') || id.includes('@hookform') || id.includes('zod')) {
                    return 'vendor-forms';
                  }
                  if (id.includes('zustand')) {
                    return 'vendor-state';
                  }
                  if (id.includes('xlsx')) {
                    return 'vendor-export';
                  }
                }
                return undefined;
              },
            },
          },
        },
  };
});
