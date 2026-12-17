import { SelectField } from "@/ui/SelectField";
import type { SportBook, SportOption } from "./sports";

const toOption = ({ id, name }: SportOption) => ({ value: id, label: name });

/** The sports of the user first, then the rest of the catalog. */
export function SportSelect({ sports, value, onChange }: { sports: SportBook; value: string; onChange: (id: string) => void }) {
  const isKnown = value === "" || sports.all.some(({ id }) => id === value);
  const others = sports.all.filter(({ isMine }) => !isMine);
  return (
    <SelectField
      label="Deporte"
      name="sport"
      required
      placeholder="Elige un deporte"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      featured={{ label: "Mis deportes", options: sports.mine.map(toOption), othersLabel: "Otros" }}
      // A removed sport stays in the sessions that had it.
      options={(isKnown ? others : [sports.get(value), ...others]).map(toOption)}
    />
  );
}
