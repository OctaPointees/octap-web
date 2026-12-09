import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';
import { fileURLToPath, URL } from 'node:url';

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const core = {
    target: loadEnv(mode, process.cwd(), '').CORE_API_URL || 'http://127.0.0.1:3000',
    changeOrigin: true,
  };
  return {
    server: {
      proxy: {
        '/v1': core,
      },
    },
    // `@octap/shared` is served as source, so the first dependency scan misses what its components
    // import. Found later, they were bundled in a second pass with a second copy of React.
    optimizeDeps: {
      include: [
        '@base-ui/react',
        '@base-ui/react/alert-dialog',
        '@base-ui/react/dialog',
        '@base-ui/react/menu',
        '@base-ui/react/popover',
        '@base-ui/react/tabs',
        '@base-ui/react/toast',
        '@daypicker/react',
        '@tanstack/react-table',
        'chrono-node/en',
        'clsx',
        'date-fns',
        'phosphor-react',
        'recharts',
        'tailwind-merge',
      ],
    },
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
  };
});
