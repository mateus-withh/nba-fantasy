import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig({
  // Identifica cada versão publicada, para avisar "o app foi atualizado"
  define: { __BUILD_ID__: JSON.stringify(String(Date.now())) },
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  // Em desenvolvimento, imita os rewrites do vercel.json para fotos e logos
  // (o prefixo mais longo vem primeiro)
  server: {
    proxy: {
      '/headshots-lg': {
        target: 'https://cdn.nba.com',
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/headshots-lg\/(\d+)/, '/headshots/nba/latest/1040x760/$1.png'),
      },
      '/headshots': {
        target: 'https://cdn.nba.com',
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/headshots\/(\d+)/, '/headshots/nba/latest/260x190/$1.png'),
      },
      '/logos': {
        target: 'https://cdn.nba.com',
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/logos\/(\d+)/, '/logos/nba/$1/global/D/logo.svg'),
      },
    },
  },
})
