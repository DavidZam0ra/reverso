import { Button } from "@/ui/Button";
import { Field } from "@/ui/Field";

export interface SeriesField<Draft> {
  readonly key: keyof Draft & string;
  readonly label: string;
  readonly placeholder: string;
  readonly maxLength?: number;
  readonly isWide?: boolean;
}

interface SeriesEditorProps<Draft> {
  series: readonly Draft[];
  empty: Draft;
  fields: readonly SeriesField<Draft>[];
  onChange: (series: readonly Draft[]) => void;
}

const MAX_SERIES = 30;

/** The parts of a workout, planned or done, such as "5 × 1000 m". */
export function SeriesEditor<Draft extends Readonly<Record<string, string>>>({
  series,
  empty,
  fields,
  onChange,
}: SeriesEditorProps<Draft>) {
  const edit = (index: number, key: string, value: string) =>
    onChange(series.map((draft, position) => (position === index ? { ...draft, [key]: value } : draft)));

  return (
    <div className="flex flex-col gap-md">
      {series.map((draft, index) => (
        // The order is the identity: series have no id of their own.
        <fieldset key={index} className="flex flex-col gap-sm rounded-seg border border-border p-md">
          <legend className="px-xs text-body-sm font-bold">Serie {index + 1}</legend>
          <div className="grid grid-cols-2 items-end gap-sm">
            {fields.map(({ key, label, placeholder, maxLength = 12, isWide = false }) => (
              <div key={key} className={isWide ? "col-span-2" : ""}>
                <Field
                  label={label}
                  name={`block-${index}-${key}`}
                  placeholder={placeholder}
                  autoComplete="off"
                  maxLength={maxLength}
                  value={draft[key]}
                  onChange={(event) => edit(index, key, event.target.value)}
                />
              </div>
            ))}
          </div>
          <Button variant="secondary" onClick={() => onChange(series.filter((_, position) => position !== index))}>
            Quitar serie {index + 1}
          </Button>
        </fieldset>
      ))}
      {series.length < MAX_SERIES ? (
        <Button variant="secondary" onClick={() => onChange([...series, empty])}>
          Añadir serie
        </Button>
      ) : null}
    </div>
  );
}
