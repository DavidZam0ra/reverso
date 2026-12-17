import type { CatalogSport } from "@/application/ports/profile-repository";

export interface SportOption extends CatalogSport {
  readonly isMine: boolean;
}

/** Finds the sport of a session, also one that has left the catalog. */
export class SportBook {
  private readonly byId: ReadonlyMap<string, SportOption>;

  constructor(readonly all: readonly SportOption[]) {
    this.byId = new Map(all.map((sport) => [sport.id, sport]));
  }

  get(id: string): SportOption {
    return this.byId.get(id) ?? { id, name: "Otro deporte", family: "other", isMine: false };
  }

  get mine(): readonly SportOption[] {
    return this.all.filter(({ isMine }) => isMine);
  }
}
