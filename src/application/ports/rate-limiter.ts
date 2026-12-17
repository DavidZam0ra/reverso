export interface RateLimit {
  /** What is limited, such as `sign-in`. */
  readonly action: string;
  readonly maxHits: number;
  readonly windowSeconds: number;
}

export interface RateLimiter {
  /** Counts one hit for `subject` and tells whether it is still within the limit. */
  allow(limit: RateLimit, subject: string): Promise<boolean>;
}
