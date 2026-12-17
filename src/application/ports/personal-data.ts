export interface PersonalDataSection {
  readonly name: string;
  /** In pages, so a long history never has to fit in memory. */
  readonly pages: AsyncIterable<readonly unknown[]>;
}

/** Everything the app stores about the signed-in user. */
export interface PersonalDataSource {
  sections(): Iterable<PersonalDataSection>;
}

/** Deletes an account and all its data for good. `userId` has to come from the session. */
export interface AccountEraser {
  erase(userId: string): Promise<void>;
}
