import path from "path";
import { defineConfig } from "vite";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import babel from "@rolldown/plugin-babel";
import tailwindcss from "@tailwindcss/vite";

// Game build output (TGIANN NUI standard): fixed file names instead of content hashes, so a release only changes
// the files whose code changed. Demo builds keep hashed names (demo.tgiann.com caches assets as immutable).
const nuiNames = { entryFileNames: "assets/[name].js", chunkFileNames: "assets/[name].js", assetFileNames: "assets/[name][extname]" };
// npm packages go to vendor.js, which stays the same between releases; the script's own code is index.js
const nuiOutput = { ...nuiNames, manualChunks: (id: string) => (id.includes("node_modules") ? "vendor" : undefined) };

export default defineConfig({
  plugins: [
    react(),
    babel({ presets: [reactCompilerPreset()] }),
    tailwindcss(),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  // Web workers are bundled apart from the page: same fixed names in the game build
  worker: { rollupOptions: { output: nuiNames } },
  base: "./",
  build: {
    rollupOptions: { output: nuiOutput },
    emptyOutDir: true,
    outDir: "../ui/build",
    chunkSizeWarningLimit: 1600,
  },
});
