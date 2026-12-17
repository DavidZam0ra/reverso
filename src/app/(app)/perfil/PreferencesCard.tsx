"use client";

import { useState, type FormEvent } from "react";
import type { Preferences } from "@/application/ports/profile-repository";
import { preferencesPayloadSchema } from "@/application/sync/apply-client-changes";
import { PREFERENCES_RECORD_ID } from "@/application/sync/client-change";
import { BottomSheet } from "@/ui/BottomSheet";
import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { Field } from "@/ui/Field";
import { ListRow, ListRowButton } from "@/ui/ListRow";
import { SelectField } from "@/ui/SelectField";
import { useLocalEdits } from "./useLocalEdits";

const toLabel = (zone: string) => zone.replaceAll("_", " ");

/** Browsers list different names for some zones, so the saved one is always added. */
function timeZoneOptions(current: string) {
  const zones = new Set([...Intl.supportedValuesOf("timeZone"), current]);
  return [...zones].sort().map((zone) => ({ value: zone, label: toLabel(zone) }));
}

export function PreferencesCard({ accountId, saved }: { accountId: string; saved: Preferences }) {
  const { edits, message, save } = useLocalEdits(accountId, "profile_preferences");
  const [isOpen, setIsOpen] = useState(false);
  const local = preferencesPayloadSchema.safeParse(edits[PREFERENCES_RECORD_ID]?.payload);
  const { displayName, timezone } = local.success ? local.data : saved;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("display-name") ?? "").trim();
    const payload = { displayName: name || null, timezone: String(form.get("timezone") ?? timezone) };
    setIsOpen(false);
    void save(PREFERENCES_RECORD_ID, { op: "upsert", payload });
  }

  return (
    <Card title="Preferencias">
      <ListRowButton label="Nombre" value={displayName ?? "Sin nombre"} onClick={() => setIsOpen(true)} />
      <ListRowButton label="Zona horaria" value={toLabel(timezone)} onClick={() => setIsOpen(true)} />
      <ListRow label="Unidades" value="km · min/km · min/100 m" />
      <ListRow label="Idioma" value="Español" />
      <p role="alert" className="text-danger empty:hidden">
        {message}
      </p>
      <BottomSheet title="Preferencias" isOpen={isOpen} onClose={() => setIsOpen(false)}>
        {isOpen ? (
          <form onSubmit={submit} className="flex flex-col gap-lg">
            <Field
              label="Nombre (opcional)"
              name="display-name"
              autoComplete="nickname"
              maxLength={80}
              defaultValue={displayName ?? ""}
            />
            <SelectField
              label="Zona horaria"
              name="timezone"
              defaultValue={timezone}
              options={timeZoneOptions(timezone)}
            />
            <Button type="submit" block>
              Guardar
            </Button>
          </form>
        ) : null}
      </BottomSheet>
    </Card>
  );
}
