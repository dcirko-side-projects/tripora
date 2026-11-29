import { useLayoutEffect, useRef } from "react";
import { addBackLayer } from "./backLayers";

export function useBackLayer(visible: boolean, close: () => boolean) {
  const latest = useRef(close);
  useLayoutEffect(() => { latest.current = close; }, [close]);
  useLayoutEffect(() => {
    if (visible) return addBackLayer(() => latest.current());
  }, [visible]);
}
