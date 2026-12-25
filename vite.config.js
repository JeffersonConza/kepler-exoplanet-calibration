import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';

// base: './' makes the built site work from any sub-folder, such as GitHub Pages.
export default defineConfig({base: './', plugins: [react()]});
