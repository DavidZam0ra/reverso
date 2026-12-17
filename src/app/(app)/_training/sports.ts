import type { CatalogSport, ChosenSport } from "@/application/ports/profile-repository";
import type { CustomSport } from "@/domain/sports/custom-sport";

export interface SportOption extends CatalogSport {
  readonly isMine: boolean;
  /** One of the sports the user trains for, so it goes first. */
  readonly isPrimary: boolean;
}

/** The catalog, with what the user said about each sport. */
export function toSportOptions(catalog: readonly CatalogSport[], chosen: readonly ChosenSport[]): SportOption[] {
  const primaryById = new Map(chosen.map(({ sportId, isPrimary }) => [sportId, isPrimary]));
  return catalog.map((sport) => ({ ...sport, isMine: primaryById.has(sport.id), isPrimary: primaryById.get(sport.id) ?? false }));
}

const byName = (a: SportOption, b: SportOption) => a.name.localeCompare(b.name, "es");
const fromCustom = ({ id, name, family, template }: CustomSport, isPrimary: boolean): SportOption => ({
  id,
  name,
  family,
  template,
  extraFields: [],
  fit: null,
  isCustom: true,
  isMine: true,
  isPrimary,
});

/** Finds the sport of a session, also one that its owner has removed. */
export class SportBook {
  /** The ones that can be chosen. */
  readonly all: readonly SportOption[];
  private readonly byId: ReadonlyMap<string, SportOption>;

  constructor(catalog: readonly SportOption[], customSports: readonly CustomSport[] = []) {
    const primary = new Set(catalog.filter(({ isPrimary }) => isPrimary).map(({ id }) => id));
    const toOption = (sport: CustomSport) => fromCustom(sport, primary.has(sport.id));
    const active = customSports.filter(({ isActive }) => isActive).map(toOption);
    this.all = [...catalog.filter(({ isCustom }) => !isCustom), ...active].sort(byName);
    this.byId = new Map([...customSports.map(toOption), ...this.all].map((sport) => [sport.id, sport]));
  }

  get(id: string): SportOption {
    return (
      this.byId.get(id) ?? {
        id,
        name: "Otro deporte",
        family: "other",
        template: "basic",
        extraFields: [],
        fit: null,
        isCustom: false,
        isMine: false,
        isPrimary: false,
      }
    );
  }

  /** The main ones first. */
  get mine(): readonly SportOption[] {
    const mine = this.all.filter(({ isMine }) => isMine);
    return [...mine.filter(({ isPrimary }) => isPrimary), ...mine.filter(({ isPrimary }) => !isPrimary)];
  }
}
