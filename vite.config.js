import { cpSync } from "node:fs";
export default {
  base: "./",
  plugins: [
    {
      name: "galeria",
      apply: "build",
      writeBundle() {
        cpSync("art/personajes", "dist/art/personajes", { recursive: true });
      },
    },
  ],
  build: {
    chunkSizeWarningLimit: 2500,
    rollupOptions: {
      output: {
        manualChunks: {
          physics: ["@dimforge/rapier3d-compat"],
          graphics: ["three"],
        },
      },
    },
  },
};
