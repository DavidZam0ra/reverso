import { SeriesEditor, type SeriesField } from "./SeriesEditor";
import { EMPTY_BLOCK, type BlockDraft } from "./session-draft";

interface BlocksEditorProps {
  blocks: readonly BlockDraft[];
  isWater: boolean;
  onChange: (blocks: readonly BlockDraft[]) => void;
}

/** Series such as "5 × 1000 m at 4:45, 90 s rest". */
export function BlocksEditor({ blocks, isWater, onChange }: BlocksEditorProps) {
  const fields: readonly SeriesField<BlockDraft>[] = [
    { key: "reps", label: "Repeticiones", placeholder: "5" },
    { key: "distance", label: "Distancia por serie (m)", placeholder: "1000" },
    { key: "duration", label: "Tiempo por serie (min)", placeholder: "3:00" },
    { key: "pace", label: isWater ? "Ritmo /100 m" : "Ritmo /km", placeholder: isWater ? "1:40" : "4:45" },
    { key: "rest", label: "Descanso (s)", placeholder: "90" },
    { key: "label", label: "Nombre de la serie", placeholder: "Calentamiento", maxLength: 80 },
  ];
  return <SeriesEditor series={blocks} empty={EMPTY_BLOCK} fields={fields} onChange={onChange} />;
}
