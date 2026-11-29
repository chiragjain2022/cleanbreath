import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, 'src'),
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    testTimeout: 15000,
    setupFiles: ['./src/tests/setup.ts'],
    include: ['src/tests/**/*.test.{ts,tsx}'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov', 'json-summary'],
      include: [
        'src/constants/**/*.ts',
        'src/i18n/index.ts',
        'src/context/**/*.tsx',
        'src/utils/**/*.ts',
        'src/services/**/*.ts',
        'src/hooks/**/*.ts',
        'src/components/ui/Card.tsx',
        'src/components/ui/Pill.tsx',
        'src/components/ui/IconBadge.tsx',
        'src/components/ui/SectionHeader.tsx',
        'src/components/ui/Skeleton.tsx',
        'src/components/ui/EmptyState.tsx',
        'src/components/ui/ErrorState.tsx',
        'src/components/ui/ErrorBoundary.tsx',
        'src/components/features/plan/ActionCard.tsx',
        'src/components/features/plan/AqiGauge.tsx',
        'src/components/features/plan/EmergencyBanner.tsx',
        'src/components/features/plan/ManualAqiModal.tsx',
        'src/components/features/impact/ImpactTracker.tsx',
      ],
      exclude: [
        'src/tests/**',
        'src/utils/exportImage.ts',
        'src/utils/themeTransition.ts',
        '**/index.ts',
      ],
      thresholds: {
        statements: 90,
        branches: 90,
        functions: 90,
        lines: 90,
      },
    },
  },
});
