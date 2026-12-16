/** Checks that the database answers. Used by the keep-alive job. */
export interface DatabaseHealth {
  ping(): Promise<void>;
}
