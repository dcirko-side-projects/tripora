import { randomUUID } from "expo-crypto";
import { actionError } from "../../core/actionError";
import type { LocalDatabase } from "../../core/localStore";
import { setPlaceVisited, type Place, type PlaceSnapshot } from "../../core/placeStore";
import { Button } from "../../ui/components";

export function PlaceVisitAction({ place, db, pending, mutate, busy, readOnly, onError }: {
  place: Place;
  db: LocalDatabase;
  pending: PlaceSnapshot["pending"];
  mutate: (action: () => void) => boolean;
  busy: boolean;
  readOnly?: boolean;
  onError: (message: string) => void;
}) {
  if (readOnly || pending.some(p => p.operation.placeId === place.id && (p.error || p.conflict))) return null;
  return (
    <Button
      title={place.visited ? "Vrati na popis za posjetiti" : "Označi posjećenim"}
      icon={place.visited ? "back" : "check"}
      variant="secondary"
      disabled={busy}
      onPress={() => {
        onError("");
        mutate(() => {
          try {
            setPlaceVisited(db, place.tripId, place.id, !place.visited, randomUUID);
          } catch (error) {
            onError(actionError(error));
            throw error;
          }
        });
      }}
    />
  );
}
