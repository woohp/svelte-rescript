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
npm i -D --allow-git=root github:woohp/svelte-rescript rescript
```

In `rescript.json`, add the dependency, the generated source directory, and in-source ESM output:

```json
{
    "sources": ["src", ".svelte-rescript"],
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

`lang="rescript"` works like `lang="res"`. All `rescript.json` settings apply to embedded scripts, because `rescript build` compiles them. ReScript build output goes through Vite's logger, so Vite's `logLevel` controls it.

## Checking

```sh
npx svelte-rescript check
```

Type-checks every `.res` file and every embedded script without starting Vite. Errors point at `.svelte` lines and columns, including errors caused by changes in other modules. Exits non-zero on errors; run it after edits.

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

## How it works

- Each embedded script is written to `.svelte-rescript/` as an ordinary ReScript module (git-ignored automatically), padded so its lines and columns match the `.svelte` file.
- `rescript build` compiles those modules with the rest of the project. The preprocessor runs an incremental build and inlines the module's JavaScript, with imports rewritten relative to the component.
- The Vite plugin syncs all components and builds at startup, then rebuilds when ReScript sources change and restarts the dev server when `rescript.json` changes. Errors appear in Vite's overlay; the last valid UI stays running.

Without Vite, the preprocessor still builds on demand; run `svelte-rescript check` for a full check.

## Troubleshooting

- **Dependency-scan parse error:** add `rescriptSvelteVite()` to the Vite plugins.
- **Module not found:** check `rescript.json` dependencies and run `npx svelte-rescript check`.
- **Undefined value in markup:** make sure the embedded script emits/imports it; check the browser console.
- **`.res` changes do not update:** use the Vite plugin or provide your own rebuild loop.

## Limitations

- No custom-component bindable props; use value and callback props.
- No ReScript-to-browser source maps. Compiler errors still map to the `.svelte` line and column.
- No completion, formatting, rename, or semantic ReScript LSP features inside `.svelte` files.
- Each preprocessed script runs an incremental `rescript build` (about 20 ms when nothing changed); large projects are not benchmarked yet.
- In dev, a component is not re-preprocessed when only a module it uses changes. Type errors still appear in the overlay; ReScript constants inlined into the component update when it is next edited or reloaded.
