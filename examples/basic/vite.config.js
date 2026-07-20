import rescript from "@jihchi/vite-plugin-rescript";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [rescript(), svelte()],
  // Vite's dependency scanner sees embedded ReScript before Svelte preprocesses it.
  // Disable discovery; dependencies are still transformed normally when requested.
  optimizeDeps: {
    noDiscovery: true,
  },
});
