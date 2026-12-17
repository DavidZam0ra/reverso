import { Button } from "@/ui/Button";
import { Field } from "@/ui/Field";
import { EMPTY_BLOCK, type BlockDraft } from "./session-draft";

interface BlocksEditorProps {
  blocks: readonly BlockDraft[];
  isWater: boolean;
  onChange: (blocks: readonly BlockDraft[]) => void;
}

const MAX_BLOCKS = 30;

/** Series such as "5 × 1000 m at 4:45, 90 s rest". */
export function BlocksEditor({ blocks, isWater, onChange }: BlocksEditorProps) {
  const fields: readonly { key: keyof BlockDraft; label: string; placeholder: string }[] = [
    { key: "reps", label: "Repeticiones", placeholder: "5" },
    { key: "distance", label: "Distancia por serie (m)", placeholder: "1000" },
    { key: "duration", label: "Tiempo por serie (min)", placeholder: "3:00" },
    { key: "pace", label: isWater ? "Ritmo /100 m" : "Ritmo /km", placeholder: isWater ? "1:40" : "4:45" },
    { key: "rest", label: "Descanso (s)", placeholder: "90" },
    { key: "label", label: "Nombre de la serie", placeholder: "Calentamiento" },
  ];
  const edit = (index: number, change: Partial<BlockDraft>) =>
    onChange(blocks.map((block, position) => (position === index ? { ...block, ...change } : block)));

  return (
    <div className="flex flex-col gap-md">
      {blocks.map((block, index) => (
        // The order is the identity: series have no id of their own.
        <fieldset key={index} className="flex flex-col gap-sm rounded-seg border border-border p-md">
          <legend className="px-xs text-body-sm font-bold">Serie {index + 1}</legend>
          <div className="grid grid-cols-2 items-end gap-sm">
            {fields.map(({ key, label, placeholder }) => (
              <Field
                key={key}
                label={label}
                name={`block-${index}-${key}`}
                placeholder={placeholder}
                autoComplete="off"
                maxLength={key === "label" ? 80 : 12}
                value={block[key]}
                onChange={(event) => edit(index, { [key]: event.target.value })}
              />
            ))}
          </div>
          <Button variant="secondary" onClick={() => onChange(blocks.filter((_, position) => position !== index))}>
            Quitar serie {index + 1}
          </Button>
        </fieldset>
      ))}
      {blocks.length < MAX_BLOCKS ? (
        <Button variant="secondary" onClick={() => onChange([...blocks, EMPTY_BLOCK])}>
          Añadir serie
        </Button>
      ) : null}
    </div>
  );
}
