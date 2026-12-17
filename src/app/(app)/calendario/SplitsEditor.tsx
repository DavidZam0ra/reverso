import type { RecordingTemplate } from "@/domain/sports/sport-family";
import { EMPTY_ACTIVITY_BLOCK, type ActivityBlockDraft } from "./activity-draft";
import { SeriesEditor, type SeriesField } from "./SeriesEditor";

interface SplitsEditorProps {
  blocks: readonly ActivityBlockDraft[];
  template: RecordingTemplate;
  onChange: (blocks: readonly ActivityBlockDraft[]) => void;
}

/** 200 splits of "12:34 " and some margin. */
const LIST_LENGTH = 1500;

const ENDURANCE_FIELDS: readonly SeriesField<ActivityBlockDraft>[] = [
  { key: "times", label: "Tiempos de cada una", placeholder: "4:49 4:45 4:45", maxLength: LIST_LENGTH, isWide: true },
  { key: "distance", label: "Distancia por serie (m)", placeholder: "1000", maxLength: LIST_LENGTH },
  { key: "reps", label: "Repeticiones", placeholder: "5" },
  { key: "rest", label: "Descanso (s)", placeholder: "90" },
  { key: "label", label: "Nombre de la serie", placeholder: "Con palas", maxLength: 120 },
];

const BLOCKS_FIELDS: readonly SeriesField<ActivityBlockDraft>[] = [
  { key: "label", label: "Qué", placeholder: "Saco, sparring, circuito…", maxLength: 120, isWide: true },
  { key: "reps", label: "Repeticiones", placeholder: "3" },
  { key: "times", label: "Tiempo de cada una (min)", placeholder: "3:00", maxLength: LIST_LENGTH },
  { key: "rest", label: "Descanso (s)", placeholder: "60" },
];

/** What was done in series: splits on the track, rounds on the bag. */
export function SplitsEditor({ blocks, template, onChange }: SplitsEditorProps) {
  const fields = template === "blocks" ? BLOCKS_FIELDS : ENDURANCE_FIELDS;
  return <SeriesEditor series={blocks} empty={EMPTY_ACTIVITY_BLOCK} fields={fields} onChange={onChange} />;
}
