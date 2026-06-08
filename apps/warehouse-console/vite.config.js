import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({
    plugins: [react()],
    resolve: {
        alias: {
            '@somba/ui-web/tokens.css': path.resolve(__dirname, '../../packages/ui-web/src/tokens.css'),
            '@somba/ui-web': path.resolve(__dirname, '../../packages/ui-web/src/index.ts'),
            '@somba/contracts': path.resolve(__dirname, '../../packages/contracts/src/index.ts'),
        },
    },
    server: {
        port: 5174,
        proxy: {
            '/api': {
                target: 'http://localhost:3000',
                changeOrigin: true,
                rewrite: function (p) { return p.replace(/^\/api/, ''); },
            },
        },
    },
});
