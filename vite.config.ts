import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 5173,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('lucide-react')) return 'vendor-icons';
            if (id.includes('react')) return 'vendor-react';
            return 'vendor-misc';
          }
          const normId = id.replace(/\\/g, '/');
          if (normId.includes('/src/data/leagues/')) {
            if (normId.includes('/coreSeasonsEpl1.ts')) {
              return 'data-core-epl1';
            }
            if (normId.includes('/coreSeasonsEpl2.ts')) {
              return 'data-core-epl2';
            }
            if (normId.includes('/coreSeasonsSpain.ts')) {
              return 'data-core-spain';
            }
            if (normId.includes('/coreSeasonsItaly.ts')) {
              return 'data-core-italy';
            }
            if (normId.includes('/coreSeasonsGerFra.ts')) {
              return 'data-core-gerfra';
            }
            if (normId.includes('/timelineEplA.ts')) {
              return 'data-tl-epl-a';
            }
            if (normId.includes('/timelineEplB.ts')) {
              return 'data-tl-epl-b';
            }
            if (normId.includes('/timelineEplC.ts')) {
              return 'data-tl-epl-c';
            }
            if (normId.includes('/timelineSpainA.ts')) {
              return 'data-tl-esp-a';
            }
            if (normId.includes('/timelineSpainB.ts')) {
              return 'data-tl-esp-b';
            }
            if (normId.includes('/timelineItalyA.ts')) {
              return 'data-tl-ita-a';
            }
            if (normId.includes('/timelineItalyB.ts')) {
              return 'data-tl-ita-b';
            }
            if (normId.includes('/timelineGerA.ts')) {
              return 'data-tl-ger-a';
            }
            if (normId.includes('/timelineGerFra.ts')) {
              return 'data-tl-gerfra';
            }
            if (normId.includes('/timelineFraWorld.ts')) {
              return 'data-tl-fraworld';
            }
            if (normId.includes('/timelineBuilder.ts')) {
              return 'data-tl-builder';
            }
            if (normId.includes('/decadeExpansion3.ts')) {
              return 'data-decades-w3';
            }
            if (normId.includes('/cultExpansion.ts')) {
              return 'data-cult-exp';
            }
            if (normId.includes('/variantsWave2.ts')) {
              return 'data-variants-w2';
            }
            if (
              normId.includes('/decadeAllTime.ts') ||
              normId.includes('/decadeExpansion2.ts')
            ) {
              return 'data-decades';
            }
            if (
              normId.includes('/era90s.ts') ||
              normId.includes('/clubExpansion.ts')
            ) {
              return 'data-era90s';
            }
            if (
              normId.includes('/epl.ts') ||
              normId.includes('/laliga.ts') ||
              normId.includes('/bundes.ts') ||
              normId.includes('/serie.ts') ||
              normId.includes('/ligue1.ts')
            ) {
              return 'data-europe';
            }
            return 'data-global';
          }
          if (id.includes('/src/engine/') || id.includes('\\src\\engine\\')) {
            return 'engine-core';
          }
          return undefined;
        },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    testTimeout: 30000,
  },
});
