import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    // Em desenvolvimento, `npm run dev` conversa com o servidor do placar (`npm start`) se ele estiver rodando.
    proxy: {
      '/api': 'http://localhost:8080',
    },
  },
});
