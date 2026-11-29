type Layer = { position: number; close: () => boolean };
const layers: Layer[] = [];
let run: string | undefined;
let position = 0;

function mark(method: "pushState" | "replaceState") {
  history[method]({ ...history.state, triporaBack: { run, position } }, "");
}

function onPop(event: PopStateEvent) {
  const target = event.state?.triporaBack;
  if (target?.run !== run) return;
  const from = position;
  position = target.position;
  if (position >= from) return;

  const top = layers.at(-1);
  if (!top && position > 0) {
    history.go(-position);
    return;
  }
  if (top && position >= top.position) {
    // A sheet or screen was closed with an in-app button. Skip its old entry.
    const parent = layers.at(-2)?.position ?? 0;
    history.go(parent - position);
    return;
  }
  while (layers.length && layers.at(-1)!.position > position) {
    const layer = layers.at(-1)!;
    if (!layer.close()) {
      history.go(from - position);
      return;
    }
    // The close callback can also remove the layer synchronously.
    remove(layer);
  }
}

function remove(layer: Layer) {
  const index = layers.indexOf(layer);
  if (index >= 0) layers.splice(index, 1);
}

export function addBackLayer(close: () => boolean) {
  if (!run) {
    run = crypto.randomUUID();
    mark("replaceState");
    window.addEventListener("popstate", onPop);
  }
  // Reuse an entry left by an in-app dismissal when possible.
  const reuse = position > (layers.at(-1)?.position ?? 0);
  if (!reuse) position++;
  mark(reuse ? "replaceState" : "pushState");
  const layer = { position, close };
  layers.push(layer);
  return () => remove(layer);
}
