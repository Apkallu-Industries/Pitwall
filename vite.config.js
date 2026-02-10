import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import obfuscator from 'vite-plugin-javascript-obfuscator'

// https://vite.dev/config/
export default defineConfig(({ command }) => {
  const isProd = command === 'build';

  return {
    base: './',
    plugins: [
      react(),
      isProd && obfuscator({
        include: [/\.(js|jsx|ts|tsx)$/],
        exclude: [/node_modules/, /src\/core\/components\/ui/], // Exclude UI components to reduce warnings and improve build speed
        options: {
          compact: true,
          controlFlowFlattening: false,
          numbersToExpressions: true,
          simplify: true,
          stringArrayThreshold: 0.75,
          splitStrings: true,
          splitStringsChunkLength: 10,
          unicodeEscapeSequence: false,
          sourceMap: false
        }
      })
    ].filter(Boolean),
    server: {
      host: '127.0.0.1',
      port: 5173,
      strictPort: true,
      allowedHosts: true,
      // Exclude large SDK directories from file watching
      watch: {
        ignored: [
          '**/MOZA_SDK/**',
          '**/Archive/**',
          '**/DDRE_Alpha_1/**',
          '**/node_modules/**',
          '**/docs/**',
          '**/release/**',
          '**/out-obf/**',
          '**/dist/**'
        ]
      },
      fs: {
        allow: ['.']
      },
      proxy: {
        '/api': {
          target: 'http://localhost:3001',
          changeOrigin: true,
          secure: false,
        },
        '/ws/telemetry': {
          target: 'ws://localhost:3021',
          ws: true,
          changeOrigin: true,
        },
      }
    },
    build: {
      sourcemap: false,
      chunkSizeWarningLimit: 2000,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules')) {
              if (id.includes('lucide-react')) return 'vendor-ui';
              if (id.includes('framer-motion')) return 'vendor-animation';
              if (id.includes('recharts')) return 'vendor-charts';
              return 'vendor';
            }
          }
        }
      }
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
        '@core': path.resolve(__dirname, './src/core'),
        '@pmr': path.resolve(__dirname, './PMR'),
        '@shared': path.resolve(__dirname, './shared'),
        '@template': path.resolve(__dirname, './Game_Template'),
      },
      extensions: ['.js', '.jsx', '.json', '.mjs', '.cjs', '.ts', '.tsx'],
    },
    optimizeDeps: {
      // Only scan the real entry point — prevents crawling MOZA_SDK/OpenSSL HTML docs
      entries: ['index.html'],
      // Exclude large SDK and vendor directories from dependency scanning
      exclude: [
        'MOZA_SDK',
        'Archive',
        'DDRE_Alpha_1',
        'docs',
        'release'
      ],
      esbuildOptions: {
        loader: {
          '.js': 'jsx',
        },
      },
    },
  }
})