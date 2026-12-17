"use client";

import { useState } from "react";
import type { CatalogSport, ChosenSport } from "@/application/ports/profile-repository";
import { userSportPayloadSchema } from "@/application/sync/apply-client-changes";
import { BottomSheet } from "@/ui/BottomSheet";
import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { Checkbox } from "@/ui/Checkbox";
import { Field } from "@/ui/Field";
import { FAMILY_STYLE } from "@/ui/sport-family-styles";
import { useLocalEdits } from "./useLocalEdits";

interface SportsCardProps {
  accountId: string;
  catalog: readonly CatalogSport[];
  chosen: readonly ChosenSport[];
}

/** So that "natacion" finds "Natación". */
function toSearchable(text: string): string {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

export function SportsCard({ accountId, catalog, chosen }: SportsCardProps) {
  const { edits, message, save } = useLocalEdits(accountId, "user_sports");
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");

  const primaryById = new Map(chosen.map(({ sportId, isPrimary }) => [sportId, isPrimary]));
  for (const [sportId, { op, payload }] of Object.entries(edits)) {
    const sport = userSportPayloadSchema.safeParse(payload);
    if (op === "upsert" && sport.success) primaryById.set(sportId, sport.data.isPrimary);
    else primaryById.delete(sportId);
  }
  const mine = catalog
    .filter(({ id }) => primaryById.has(id))
    .sort((a, b) => Number(primaryById.get(b.id)) - Number(primaryById.get(a.id)));
  const found = catalog.filter(({ name }) => toSearchable(name).includes(toSearchable(search.trim())));

  const choose = (sportId: string, isPrimary: boolean) => save(sportId, { op: "upsert", payload: { isPrimary } });
  const remove = (sportId: string) => save(sportId, { op: "delete", payload: {} });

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
        {message}
      </p>
      <Button variant="secondary" onClick={() => setIsOpen(true)}>
        Elegir deportes
      </Button>
      <BottomSheet title="Mis deportes" isOpen={isOpen} onClose={() => setIsOpen(false)}>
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
          {found.map(({ id, name }) => {
            const isPrimary = primaryById.get(id);
            return (
              <li key={id} className="flex items-center justify-between gap-md">
                <Checkbox
                  checked={isPrimary !== undefined}
                  onChange={(event) => void (event.target.checked ? choose(id, false) : remove(id))}
                >
                  {name}
                </Checkbox>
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
              </li>
            );
          })}
        </ul>
        <Button block onClick={() => setIsOpen(false)}>
          Listo
        </Button>
      </BottomSheet>
    </Card>
  );
}
