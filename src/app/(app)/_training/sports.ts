import type { CatalogSport } from "@/application/ports/profile-repository";
import type { CustomSport } from "@/domain/sports/custom-sport";

export interface SportOption extends CatalogSport {
  readonly isMine: boolean;
}

const byName = (a: SportOption, b: SportOption) => a.name.localeCompare(b.name, "es");
const fromCustom = ({ id, name, family, template }: CustomSport): SportOption => ({
  id,
  name,
  family,
  template,
  extraFields: [],
  fit: null,
  isCustom: true,
  isMine: true,
});

/** Finds the sport of a session, also one that its owner has removed. */
export class SportBook {
  /** The ones that can be chosen. */
  readonly all: readonly SportOption[];
  private readonly byId: ReadonlyMap<string, SportOption>;

  constructor(catalog: readonly SportOption[], customSports: readonly CustomSport[] = []) {
    const active = customSports.filter(({ isActive }) => isActive).map(fromCustom);
    this.all = [...catalog.filter(({ isCustom }) => !isCustom), ...active].sort(byName);
    this.byId = new Map([...customSports.map(fromCustom), ...this.all].map((sport) => [sport.id, sport]));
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
      }
    );
  }

  get mine(): readonly SportOption[] {
    return this.all.filter(({ isMine }) => isMine);
  }
}
