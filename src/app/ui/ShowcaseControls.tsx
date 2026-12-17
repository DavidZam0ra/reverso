"use client";

import { useState } from "react";
import { BottomSheet } from "@/ui/BottomSheet";
import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { Field } from "@/ui/Field";
import { SegmentedControl } from "@/ui/SegmentedControl";

const VIEWS = [
  { value: "month", label: "Mes" },
  { value: "week", label: "Semana" },
] as const;

export function ShowcaseControls() {
  const [view, setView] = useState<"month" | "week">("month");
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  return (
    <Card title="Selector y hoja inferior">
      <SegmentedControl label="Vista" options={VIEWS} value={view} onChange={setView} />
      <Button variant="secondary" onClick={() => setIsSheetOpen(true)}>
        Abrir hoja
      </Button>
      <BottomSheet title="Añadir motivo" isOpen={isSheetOpen} onClose={() => setIsSheetOpen(false)}>
        <Field label="Motivo" name="reason" />
        <Button block onClick={() => setIsSheetOpen(false)}>
          Guardar
        </Button>
      </BottomSheet>
    </Card>
  );
}
