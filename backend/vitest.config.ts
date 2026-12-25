import { availableParallelism } from 'node:os';
import { defineConfig } from 'vitest/config';

const halfOfCores = Math.max(1, Math.floor(availableParallelism() / 2));

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    // Half the cores, so the machine stays usable. One of that half is for Vitest's own process,
    // except on small machines, where it is mostly idle and one worker would double the run.
    maxWorkers: Math.max(Math.min(2, halfOfCores), halfOfCores - 1),
  },
});
