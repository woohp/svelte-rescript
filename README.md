# svelte-rescript

Experimental Svelte 5 preprocessor for writing component scripts in ReScript.

```svelte
<script lang="res">
type counter = {mutable value: int}
type props = {name: string}

let count = SvelteRunes.state({value: 0})
let props: props = SvelteRunes.props()
let increment = () => count.value = count.value + 1
</script>

<button onclick={increment}>{props.name}: {count.value}</button>
```

A runnable Vite project is available in [`examples/basic`](examples/basic).

## Status

This package is an early experiment. It currently targets Svelte 5, ReScript 12, and Node 20.11 or newer. Embedded editor support and ReScript-to-JavaScript source maps are not available.

## Setup

Install `svelte-rescript`, `rescript`, and `svelte`, then add the package to `rescript.json`:

```json
{
  "dependencies": ["svelte-rescript"]
}
```

For Vite, use the companion plugin below. It runs the initial ReScript build, owns the development watcher, and disables Vite's incompatible raw-script dependency scan.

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

Import Svelte components without raw JavaScript by using a component directive inside the ReScript block:

```res
// @svelte-component CounterButton from "./CounterButton.svelte"
```

The imported name can then be used normally as `<CounterButton />` in the component markup.

The preprocessor handles `lang="res"` and `lang="rescript"`. Existing JavaScript and TypeScript scripts are left unchanged.

## Conventions

Use `SvelteRunes.state`, `derived`, `effect`, and `props` to emit Svelte 5 runes.

ReScript lexical bindings are immutable. For writable scalar state, use a standard `ref`:

```res
let count = SvelteRunes.state(ref(0))
let increment = () => count := count.contents + 1
```

Reference it as `{count.contents}` in markup. Mutable records provide nicer field names for state with several values.

ReScript exports every top-level binding, while a Svelte instance script normally treats them as private. Instance exports are therefore removed by default. Select a public component API explicitly:

```res
// @svelte-export focus, reset
```

Module scripts preserve all exports by default; the same directive restricts them when desired.

## Current limitations

- Custom-component bindable props are not supported. Prefer typed value and callback props such as `value` and `onChange`.
- ReScript does not emit the source maps needed to map browser-generated JavaScript back into an embedded block. Compiler diagnostics are mapped to the component line and column.
- Completion, formatting, rename, and semantic ReScript language-server features are not available inside `.svelte` files. A virtual-document editor extension is required.
- Non-Vite integrations must arrange an initial ReScript build and watcher themselves.
- Each changed embedded script launches `bsc`; startup performance on large component sets has not yet been benchmarked.
