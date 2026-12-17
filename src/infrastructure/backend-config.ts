import { z } from "zod";

const schema = z.object({ AMPLIFY_BACKEND_URL: z.url(), AMPLIFY_BACKEND_PUBLISHABLE_KEY: z.string().min(1) });

export interface BackendConfig {
  readonly url: string;
  readonly publishableKey: string;
}

/** Read on use, not on import: the build and the checks in CI run without a backend. */
export function readBackendConfig(): BackendConfig {
  const env = schema.parse(process.env);
  return { url: env.AMPLIFY_BACKEND_URL.replace(/\/$/, ""), publishableKey: env.AMPLIFY_BACKEND_PUBLISHABLE_KEY };
}

export const BACKEND_TIMEOUT_MS = 10_000;
