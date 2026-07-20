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

## Conventions and limitations

- Use `SvelteRunes.state`, `derived`, `effect`, and `props` to emit Svelte 5 runes.
- ReScript bindings are immutable. For writable state, use a mutable record passed to `state` and reference its fields in markup.
- Bindable props are not currently supported because Svelte requires `$bindable` inside a JavaScript `$props` destructuring fallback, which ReScript does not emit.
- All top-level ReScript exports are removed from instance scripts. A module script preserves ReScript's exports.
- External `.res` modules must already be built by ReScript.
- Component import directives and generated ReScript module imports are resolved relative to the `.svelte` component.
- Compiler diagnostics are mapped to the component filename and approximate script line.
- Namespaced ReScript projects and custom `compiler-flags` have not been validated yet.
- There is currently no completion, formatting, or semantic ReScript language-server support inside `.svelte` files.
