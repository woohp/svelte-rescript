# svelte-rescript

Experimental Svelte 5 preprocessor for writing component scripts in ReScript.

```svelte
<script lang="res">
type props = {name: string}

let count = SvelteRunes.state(ref(0))
let props: props = SvelteRunes.props()
let increment = () => count := count.contents + 1
</script>

<button onclick={increment}>{props.name}: {count.contents}</button>
```

A runnable Vite project is available in [`examples/basic`](examples/basic).

## Status

Supported versions:

- Svelte 5
- ReScript 12.3.x
- Node.js 20.11 or newer
- Vite 7 or 8 when using the companion plugin

This remains an experimental package. Browser source maps and embedded semantic editor tooling are not available yet.

## Installation

Install the preprocessor and ReScript alongside the Svelte dependencies already used by the application:

```sh
npm install --save-dev svelte-rescript rescript
```

Add the bindings package to `rescript.json`:

```json
{
  "dependencies": ["svelte-rescript"]
}
```

The adapter supports standard and namespaced ReScript projects, along with `compiler-flags` and legacy `bsc-flags` from `rescript.json`.

## Svelte configuration

```js
// svelte.config.js
import { rescriptPreprocess } from "svelte-rescript";

export default {
  preprocess: [rescriptPreprocess()],
};
```

The preprocessor handles `lang="res"` and `lang="rescript"`. Existing JavaScript and TypeScript scripts are left unchanged.

## Vite configuration

The companion plugin:

- runs the initial ReScript build before Vite transforms components;
- watches configured ReScript source directories and runs serialized incremental builds;
- avoids Vite scanning raw ReScript as JavaScript.

```js
// vite.config.js
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { rescriptSvelteVite } from "svelte-rescript/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [rescriptSvelteVite(), svelte()],
});
```

Non-Vite integrations must run an initial `rescript build` and arrange rebuilds when `.res` or `.resi` sources change.

## Svelte runes

`SvelteRunes` provides typed bindings for `state`, `derived`, `effect`, `props`, and `untrack`. These compile to forms recognized by the Svelte compiler.

Props should have an explicit record type:

```res
type props = {
  title: string,
  onSave: string => unit,
}

let props: props = SvelteRunes.props()
```

ReScript lexical bindings are immutable. For writable scalar state, use a standard `ref`:

```res
let count = SvelteRunes.state(ref(0))
let increment = () => count := count.contents + 1
```

Reference it as `{count.contents}` in markup. Mutable records provide nicer field names for state with several values:

```res
type form = {mutable name: string, mutable saving: bool}
let form = SvelteRunes.state({name: "", saving: false})
```

## External ReScript modules

Only bindings emitted by the embedded script are visible to Svelte markup. Reference an external ReScript module inside the script so ReScript emits its import:

```res
let formatCount = Formatter.count
```

```svelte
<p>{formatCount(count.contents)}</p>
```

Using `{Formatter.count(...)}` only in markup does not cause ReScript to import `Formatter`.

## Importing Svelte components

Use a component directive inside the ReScript block:

```res
// @svelte-component CounterButton from "./CounterButton.svelte"
```

The name must be a capitalized JavaScript identifier. The default component import is resolved relative to the `.svelte` file and can be used normally in markup:

```svelte
<CounterButton count={count.contents} onIncrement={increment} />
```

## Component exports

ReScript exports every top-level binding, while Svelte instance bindings are normally private. Instance exports are removed by default. Select a public component API explicitly:

```res
// @svelte-export focus, reset
```

Module scripts preserve all exports by default; adding the same directive restricts them to the selected names.

## Options

```js
rescriptPreprocess({
  projectRoot: undefined,      // Override automatic rescript.json discovery
  longLanguageName: true,     // Also process lang="rescript"
});

rescriptSvelteVite({
  buildArgs: [],               // Extra rescript build arguments
  silent: false,               // Hide ReScript process output
});
```

## Current limitations

- Custom-component bindable props are not supported. Prefer typed value and callback props such as `value` and `onChange`.
- ReScript does not emit the source maps needed to map browser-generated JavaScript back into an embedded block. Compiler diagnostics are mapped to the component line and column.
- Completion, formatting, rename, and semantic ReScript language-server features are not available inside `.svelte` files. A virtual-document editor extension is required.
- Each changed embedded script launches `bsc`; startup performance on large component sets has not yet been benchmarked.
