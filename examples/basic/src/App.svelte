<script lang="res">
// @svelte-component CounterButton from "./CounterButton.svelte"

type counter = {mutable value: int}

let counter = SvelteRunes.state({value: 0})
let doubled = SvelteRunes.derived(counter.value * 2)
let increment = () => counter.value = counter.value + 1
let reset = () => counter.value = 0
let formatCount = Formatter.count
let hmrMessage = HmrProbe.message
</script>

<main>
  <p class="eyebrow">Experimental preprocessor</p>
  <h1>Svelte + ReScript</h1>
  <p class="summary">
    The component logic below is compiled from an embedded
    <code>&lt;script lang="res"&gt;</code> block.
  </p>

  <section class="card">
    <p class="count">{formatCount(counter.value)}</p>
    <p>Derived value: {doubled}</p>
    <p data-testid="hmr-probe">Watcher: {hmrMessage()}</p>

    <div class="actions">
      <CounterButton
        label="Increment"
        count={counter.value}
        onIncrement={increment}
      />
      <button class="secondary" onclick={reset}>Reset</button>
    </div>
  </section>
</main>
