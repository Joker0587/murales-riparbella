import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Public client settings only for this branch's Vercel Preview.
if (process.env.VERCEL_ENV === 'preview' && process.env.VERCEL_GIT_COMMIT_REF === 'feature/v3-redazione'
    && !process.env.VITE_SUPABASE_URL && !process.env.VITE_SUPABASE_PUBLISHABLE_KEY) {
  process.env.VITE_SUPABASE_URL = 'https://teeqndylvwnlopsepzjq.supabase.co'
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_IjSuQkDFF9-r0s1k0cRJQQ_BmlYN-3J'
}

export default defineConfig({
  plugins: [react()],
  build: { rollupOptions: { input: ['index.html', 'admin.html'] } },
})
