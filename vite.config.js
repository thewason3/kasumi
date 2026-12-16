export default {
  base: "./",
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
