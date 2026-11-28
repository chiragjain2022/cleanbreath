import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    testTimeout: 15000,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov', 'json-summary'],
      include: [
        'src/constants/**/*.ts',
        'src/utils/**/*.ts',
        'src/services/**/*.ts',
        'src/hooks/**/*.ts',
        'src/components/ActionCard.tsx',
        'src/components/AqiGauge.tsx',
        'src/components/EmergencyBanner.tsx',
        'src/components/ErrorBoundary.tsx',
        'src/components/ImpactTracker.tsx',
        'src/components/ManualAqiModal.tsx',
      ],
      exclude: [
        'src/**/*.test.{ts,tsx}',
        'src/test/**',
        'src/utils/exportImage.ts',
      ],
      thresholds: {
        statements: 85,
        branches: 78,
        functions: 85,
        lines: 85,
      },
    },
  },
});
