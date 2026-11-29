import { useCallback, useLayoutEffect, useRef, useState } from "react";
import type { TripSection } from "../features/trips/TripOverviewScreen";
import { addBackLayer } from "./backLayers";

export type Screen = {
  screen: "trips" | "sync" | "account";
  tripId?: string;
  section: TripSection;
};
const home: Screen = { screen: "trips", section: "overview" };
type Visit = { screen: Screen; removeBackLayer: () => void };

export function useScreenHistory(busy: boolean) {
  const [current, setCurrent] = useState(home);
  const visits = useRef<Visit[]>([]);
  const blocked = useRef(busy);
  useLayoutEffect(() => { blocked.current = busy; }, [busy]);
  useLayoutEffect(() => () => {
    for (const visit of visits.current) visit.removeBackLayer();
    visits.current = [];
  }, []);

  const back = useCallback(() => {
    if (blocked.current) return;
    visits.current.pop()?.removeBackLayer();
    setCurrent(visits.current.at(-1)?.screen ?? home);
  }, []);

  function open(next: Screen) {
    const last = visits.current.at(-1)?.screen ?? home;
    if (blocked.current || (last.screen === next.screen && last.tripId === next.tripId && last.section === next.section)) return;
    const removeBackLayer = addBackLayer(() => {
      if (blocked.current) return false;
      back();
      return true;
    });
    visits.current.push({ screen: next, removeBackLayer });
    setCurrent(next);
  }

  const removeVisits = useCallback((matches: (screen: Screen) => boolean) => {
    visits.current = visits.current.filter(visit => {
      if (!matches(visit.screen)) return true;
      visit.removeBackLayer();
      return false;
    });
    setCurrent(visits.current.at(-1)?.screen ?? home);
  }, []);

  return { current, back, open, removeVisits, canGoBack: current !== home };
}
