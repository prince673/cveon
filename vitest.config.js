import { defineConfig } from 'vitest/config'

// Tests render JSX components directly. Vite's React plugin is not loaded
// here, so tell Vitest's esbuild step to use the automatic JSX runtime that
// the app itself compiles with.
export default defineConfig({
  esbuild: { jsx: 'automatic' },
})
