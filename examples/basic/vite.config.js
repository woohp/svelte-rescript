import { rescriptSvelteVite } from "svelte-rescript/vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defineConfig } from "vite";

export default defineConfig({
    plugins: [rescriptSvelteVite(), svelte()],
});
