"use client";

import { useState } from "react";
import type { CatalogSport, ChosenSport } from "@/application/ports/profile-repository";
import { userSportPayloadSchema } from "@/application/sync/apply-client-changes";
import { customSportPayloadSchema } from "@/application/sync/record-payloads";
import { nameKey } from "@/domain/shared/name-key";
import { BottomSheet } from "@/ui/BottomSheet";
import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { Checkbox } from "@/ui/Checkbox";
import { Field } from "@/ui/Field";
import { FAMILY_STYLE } from "@/ui/sport-family-styles";
import { CustomSportForm, type CustomSportPayload } from "./CustomSportForm";
import { useLocalEdits } from "./useLocalEdits";

interface SportsCardProps {
  accountId: string;
  catalog: readonly CatalogSport[];
  chosen: readonly ChosenSport[];
}

type SportRow = Pick<CatalogSport, "id" | "name" | "family" | "template" | "isCustom">;

const NEW_SPORT: CustomSportPayload = { name: "", family: "other", template: "basic" };

export function SportsCard({ accountId, catalog, chosen }: SportsCardProps) {
  const { edits, message, save } = useLocalEdits(accountId, "user_sports");
  const custom = useLocalEdits(accountId, "custom_sports");
  const [isOpen, setIsOpen] = useState(false);
  /** The sport of the user being written; without id it is new. */
  const [editing, setEditing] = useState<{ id: string | null; sport: CustomSportPayload } | null>(null);
  const [search, setSearch] = useState("");

  const primaryById = new Map(chosen.map(({ sportId, isPrimary }) => [sportId, isPrimary]));
  for (const [sportId, { op, payload }] of Object.entries(edits)) {
    const sport = userSportPayloadSchema.safeParse(payload);
    if (op === "upsert" && sport.success) primaryById.set(sportId, sport.data.isPrimary);
    else primaryById.delete(sportId);
  }
  const removed = new Set(Object.entries(custom.edits).flatMap(([id, { op }]) => (op === "delete" ? [id] : [])));
  const written = Object.entries(custom.edits).flatMap(([id, { payload }]): SportRow[] => {
    const sport = customSportPayloadSchema.safeParse(payload);
    return sport.success ? [{ id, ...sport.data, isCustom: true }] : [];
  });
  const sports = [...catalog.filter(({ id }) => !written.some((sport) => sport.id === id)), ...written]
    .filter(({ id }) => !removed.has(id))
    .sort((a, b) => a.name.localeCompare(b.name, "es"));
  const mine = sports
    .filter(({ id }) => primaryById.has(id))
    .sort((a, b) => Number(primaryById.get(b.id)) - Number(primaryById.get(a.id)));
  const found = sports.filter(({ name }) => nameKey(name).includes(nameKey(search)));

  const choose = (sportId: string, isPrimary: boolean) => save(sportId, { op: "upsert", payload: { isPrimary } });
  const remove = (sportId: string) => save(sportId, { op: "delete", payload: {} });

  async function saveCustom(sport: CustomSportPayload) {
    const id = editing?.id ?? crypto.randomUUID();
    setEditing(null);
    setSearch("");
    await custom.save(id, { op: "upsert", payload: sport });
    // Who makes a sport does it.
    if (!primaryById.has(id)) await choose(id, false);
  }

  async function removeCustom(id: string) {
    setEditing(null);
    await remove(id);
    await custom.save(id, { op: "delete", payload: {} });
  }

  return (
    <Card title="Mis deportes">
      {mine.length > 0 ? (
        <ul aria-label="Deportes elegidos" className="flex flex-wrap gap-sm">
          {mine.map(({ id, name, family }) => (
            <li
              key={id}
              className={`rounded-pill px-md py-xs text-body-sm font-bold ${FAMILY_STYLE[family].fill} ${FAMILY_STYLE[family].text}`}
            >
              {name}
              {primaryById.get(id) ? " · principal" : ""}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-text-muted">Aún no has elegido ninguno. Elige los que haces.</p>
      )}
      <p role="alert" className="text-danger empty:hidden">
        {message || custom.message}
      </p>
      <Button variant="secondary" onClick={() => setIsOpen(true)}>
        Elegir deportes
      </Button>
      <BottomSheet
        title={editing ? (editing.id ? "Editar deporte" : "Nuevo deporte") : "Mis deportes"}
        isOpen={isOpen}
        onClose={() => {
          setIsOpen(false);
          setEditing(null);
        }}
      >
        {editing ? (
          <CustomSportForm
            initial={editing.sport}
            takenNames={sports.filter(({ id }) => id !== editing.id).map(({ name }) => name)}
            onSave={(sport) => void saveCustom(sport)}
            onCancel={() => setEditing(null)}
            onRemove={editing.id ? () => void removeCustom(editing.id ?? "") : undefined}
          />
        ) : (
          <>
            <Field
              label="Buscar deporte"
              name="sport-search"
              type="search"
              autoComplete="off"
              maxLength={80}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            {found.length === 0 ? <p className="text-text-muted">No hay ningún deporte con ese nombre.</p> : null}
            <ul className="flex flex-col">
              {found.map(({ id, name, family, template, isCustom }) => {
                const isPrimary = primaryById.get(id);
                return (
                  <li key={id} className="flex items-center justify-between gap-md">
                    <Checkbox
                      checked={isPrimary !== undefined}
                      onChange={(event) => void (event.target.checked ? choose(id, false) : remove(id))}
                    >
                      {name}
                    </Checkbox>
                    <div className="flex gap-sm">
                      {isCustom ? (
                        <Button variant="secondary" aria-label={`Editar ${name}`} onClick={() => setEditing({ id, sport: { name, family, template } })}>
                          Editar
                        </Button>
                      ) : null}
                      {isPrimary === undefined ? null : (
                        <button
                          type="button"
                          aria-pressed={isPrimary}
                          aria-label={`${name}, principal`}
                          onClick={() => void choose(id, !isPrimary)}
                          className="min-h-touch rounded-seg border border-border-control px-md text-body-sm font-bold text-text-muted aria-pressed:border-accent aria-pressed:text-accent"
                        >
                          Principal
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
            <Button variant="secondary" block onClick={() => setEditing({ id: null, sport: { ...NEW_SPORT, name: search.trim() } })}>
              Crear un deporte
            </Button>
            <Button block onClick={() => setIsOpen(false)}>
              Listo
            </Button>
          </>
        )}
      </BottomSheet>
    </Card>
  );
}
