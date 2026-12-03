# svelte-rescript

Use ReScript in Svelte components:

```svelte
<script lang="res">
let count = SvelteRunes.state(ref(0))
let increment = () => count := count.contents + 1
</script>

<button onclick={increment}>{count.contents}</button>
```

Experimental. Targets Svelte 5, ReScript 12.3, Node 20.11+, and Vite 7/8. Not published yet.

## Setup

```sh
npm i -D svelte-rescript rescript
```

Add the dependency and use in-source ESM output in `rescript.json`:

```json
{
    "dependencies": ["svelte-rescript"],
    "package-specs": {
        "module": "esmodule",
        "in-source": true
    },
    "suffix": ".res.js"
}
```

```js
// svelte.config.js
import { rescriptPreprocess } from "svelte-rescript";

export default {
    preprocess: [rescriptPreprocess()],
};
```

```js
// vite.config.js
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { rescriptSvelteVite } from "svelte-rescript/vite";
import { defineConfig } from "vite";

export default defineConfig({
    plugins: [rescriptSvelteVite(), svelte()],
});
```

Run Vite normally. See [`examples/basic`](examples/basic) for a complete app.

## Runes

Available bindings: `state`, `derived`, `effect`, `props`, and `untrack`.

Use a `ref` or mutable record for writable state:

```res
let count = SvelteRunes.state(ref(0))
let increment = () => count := count.contents + 1

type form = {mutable name: string, mutable saving: bool}
let form = SvelteRunes.state({name: "", saving: false})
```

Annotate props. Prefer callback props over custom-component `bind:`:

```res
type props = {
  value: int,
  onChange: int => unit,
}

let props: props = SvelteRunes.props()
let increment = () => props.onChange(props.value + 1)
```

## External modules

Reference external `.res` modules inside the script block so ReScript emits their imports:

```res
let formatCount = Formatter.count
```

Then use `{formatCount(...)}` in markup. Referencing `Formatter` only in markup does not import it.

## Svelte component imports

```res
// @svelte-component CounterButton from "./CounterButton.svelte"
```

Use `<CounterButton />` normally in markup. Names must start with a capital letter. Paths are relative to the `.svelte` file.

## Exports

Instance bindings are private by default. Export selected component methods with:

```res
// @svelte-export focus, reset
```

Module scripts are supported:

```svelte
<script module lang="res">
let answer = 42
</script>
```

Module scripts export all top-level bindings unless `@svelte-export` restricts them.

## Options

```js
rescriptPreprocess({
    projectRoot: undefined, // override rescript.json discovery
    longLanguageName: true, // also accept lang="rescript"
});

rescriptSvelteVite({
    buildArgs: [], // extra `rescript build` args
    silent: false,
});
```

Namespaces, `compiler-flags`, and legacy `bsc-flags` are supported.

## How it works

- The Vite plugin runs the initial ReScript build and watches configured ReScript source directories.
- The preprocessor compiles embedded scripts with project-local `bsc` and rewrites generated imports relative to the component.
- ReScript source changes trigger serialized incremental builds. Errors appear in Vite's overlay; the last valid UI stays running.
- Scratch files live under `node_modules/.cache/svelte-rescript`.

Non-Vite integrations must run an initial `rescript build` and rebuild when `.res` or `.resi` files change.

## Troubleshooting

- **Dependency-scan parse error:** use `rescriptSvelteVite()` before `svelte()`.
- **Module not found:** check `rescript.json` dependencies and run `rescript build`.
- **Undefined value in markup:** make sure the embedded script emits/imports it; check the browser console.
- **`.res` changes do not update:** use the Vite plugin or provide your own rebuild loop.
- **Changed `rescript.json`:** restart the Vite dev server.

## Limitations

- No custom-component bindable props; use value and callback props.
- No ReScript-to-browser source maps. Compiler errors still map to the `.svelte` line and column.
- No completion, formatting, rename, or semantic ReScript LSP features inside `.svelte` files.
- Each changed embedded script launches `bsc`; large-project startup performance is not benchmarked yet.
