import { BACKEND_TIMEOUT_MS, readBackendConfig } from "@/infrastructure/backend-config";

interface DataApiRequest {
  readonly method?: "GET" | "POST" | "PATCH" | "DELETE";
  readonly body?: unknown;
  readonly prefer?: string;
}

export class DataApiError extends Error {
  override readonly name = "DataApiError";
  constructor(
    readonly status: number,
    resource: string,
  ) {
    // No response body: it can quote the user's data.
    super(`Data API answered ${status} on ${resource}`);
  }
}

/** Queries the database as one user, so row level security applies to every call (ADR 0001). */
export class DataApi {
  constructor(private readonly accessToken: string) {}

  /** `path` is a table plus its PostgREST query; encode any value that comes from outside. */
  async request(path: string, { method = "GET", body, prefer }: DataApiRequest = {}): Promise<unknown> {
    const { url, publishableKey } = readBackendConfig();
    const response = await fetch(`${url}/rest/${path}`, {
      method,
      headers: {
        apikey: publishableKey,
        authorization: `Bearer ${this.accessToken}`,
        "content-type": "application/json",
        ...(prefer && { prefer }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(BACKEND_TIMEOUT_MS),
    });
    if (!response.ok) throw new DataApiError(response.status, path.split("?")[0] ?? path);
    const text = await response.text();
    return text ? (JSON.parse(text) as unknown) : null;
  }
}
