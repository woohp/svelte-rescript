<script lang="res">
type props = {
  label: string,
  count: int,
  onIncrement: unit => unit,
}

let props: props = SvelteRunes.props()
</script>

<button onclick={props.onIncrement}>
  {props.label}: {props.count}
</button>
