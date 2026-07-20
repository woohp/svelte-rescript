# Basic example

This Vite app demonstrates:

- ReScript inside `<script lang="res">`
- Svelte 5 `$state`, `$derived`, and `$props` through `SvelteRunes`
- Typed callback props between Svelte components
- Importing a Svelte component from an embedded ReScript script
- Exposing a separately compiled `Formatter.res` function to Svelte markup
- Automatic ReScript build/rebuild integration through `svelte-rescript/vite`

From this directory:

```sh
npm install
npm run dev
```

Create a production build with:

```sh
npm run build
```

Run the browser integration test with:

```sh
npx playwright install chromium
npm run test:e2e
```
