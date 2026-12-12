import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// AMPLIFY_BACKEND_URL / AMPLIFY_BACKEND_PUBLISHABLE_KEY are injected by Amplify Gen 3
// into every deployment (and by `aws amplifygen3 local run`). The publishable key is
// safe in browser code: it only grants anon / the signed-in user, and RLS guards rows.
export default defineConfig({
  plugins: [react()],
  define: {
    'import.meta.env.AMPLIFY_BACKEND_URL': JSON.stringify(process.env.AMPLIFY_BACKEND_URL ?? ''),
    'import.meta.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY': JSON.stringify(process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? ''),
  },
  test: { environment: 'jsdom', globals: true },
} as any)
