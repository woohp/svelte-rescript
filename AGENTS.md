# Agent notes

## Check

```sh
npm run check && npm test && npm run build && npm run test:pack
cd examples/basic && npm run build && npm run test:e2e
```

`npm run check` runs oxfmt and type-aware oxlint, including TypeScript type checking; `npm run format` fixes formatting. Formatting settings mirror `~/projects/poker` without its Vite+ toolchain, which would replace the real Vite this plugin is tested against.

Keep commits focused and generated output untracked.

## Decisions / traps

- Support: Svelte 5, ReScript 12.3, Node 20.11+, Vite 7/8.
- Project imports require in-source ESM `.res.js` output.
- Keep compiler scratch under `<project>/node_modules/.cache/svelte-rescript`; OS temp breaks ReScript relative imports.
- Keep Vite `optimizeDeps.noDiscovery`; its scanner sees raw ReScript before preprocessing.
- Do not use `rescript watch`: 12.3 can delete its own `lib/watch.lock` and exit. Reuse Vite's watcher for configured source dirs and serialize `rescript build`; independent watchers leak in middleware/Vitest mode.
- Direct `bsc` needs project/dependency `lib/ocaml`, config flags, and `-bs-ns` from `.mlmap`.
- Keep directives line-preserving for diagnostics:
    - `// @svelte-component Name from "./Name.svelte"`
    - `// @svelte-export name, other`
- Strip instance exports unless selected. Preserve module-script exports unless restricted.
- Runes must reach Svelte as exact `$state`, `$derived`, `$effect`, and `$props` calls. Writable state uses `ref` or mutable records.
- `$bindable` is intentionally unsupported; use callback props.
- ReScript supplies no usable browser source maps; do not fake them.

## Tests

- Cover transformations through both ReScript and Svelte compilation.
- `test:pack` catches package-content/export mistakes.
- Playwright mutates `HmrProbe.res`; restore it in `finally` and keep one worker.
- HMR errors must retain valid UI, show Vite's overlay, and recover.
