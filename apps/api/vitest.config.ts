import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // The API tests share one database (and its PIN sign-in counter): run the files one at a time.
    fileParallelism: false,
    // Every PIN sign-in checks the PIN against each staff member's bcrypt hash.
    testTimeout: 30_000,
  },
});
