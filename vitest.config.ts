import { defineWorkersConfig } from "@cloudflare/vitest-pool-workers/config";

// Tests run inside workerd so Durable Object SQLite behaves like production.
// We wire the DO explicitly (rather than via configPath) to skip the Vite-
// managed `assets` binding, which has no static directory during tests.
export default defineWorkersConfig({
  test: {
    // `ref/` holds third-party reference code (e.g. vscode-pets) with its own
    // tests that import runtime-only modules like `vscode`; keep it out.
    exclude: ["**/node_modules/**", "**/dist/**", "ref/**"],
    poolOptions: {
      workers: {
        main: "./src/worker/index.ts",
        isolatedStorage: false,
        miniflare: {
          compatibilityDate: "2025-07-01",
          durableObjects: {
            ROOM: { className: "RoomDO", useSQLite: true },
          },
        },
      },
    },
  },
});
