import { DEFAULT_URL } from "./board.js";

/**
 * The kinds of sender.
 * @example
 * ```ts
 * import { SOURCE_TYPES } from "@johnmorrisdotca/sumilabu-client";
 *
 * console.log(SOURCE_TYPES.join(", "));
 * ```
 */
export const SOURCE_TYPES = ["app", "server", "job", "deploy", "device", "service"] as const;
/**
 * One of `SOURCE_TYPES`.
 * @example
 * ```ts
 * import { type SourceType } from "@johnmorrisdotca/sumilabu-client";
 *
 * const type: SourceType = "job";
 * console.log(type);
 * ```
 */
export type SourceType = (typeof SOURCE_TYPES)[number];

/**
 * Who is reporting.
 * @example
 * ```ts no-run
 * import { type TelemetryOptions } from "@johnmorrisdotca/sumilabu-client";
 *
 * export const options: TelemetryOptions = { project: "my-app", token: "the key", sourceId: "my-app-web" };
 * ```
 */
export type TelemetryOptions = {
  /** The project's key, such as `my-app`. */
  project: string;
  /** The project's telemetry key, which is not its board key. Without one nothing is sent. */
  token: string | null | undefined;
  /** This sender's own name in the project, such as `my-app-web`. */
  sourceId: string;
  sourceType?: SourceType;
  displayName?: string;
  environment?: string;
  host?: string;
  service?: string;
  /** The whole address to post to. */
  url?: string;
  /** How long to wait, in milliseconds. 800 unless given, so that a slow answer never holds a page up. */
  timeoutMs?: number;
  /** The `fetch` to call. The global one unless given. */
  fetch?: typeof globalThis.fetch;
};

/**
 * One thing that happened.
 * @example
 * ```ts no-run
 * import { type TelemetryEvent } from "@johnmorrisdotca/sumilabu-client";
 *
 * export const event: TelemetryEvent = { event: "import_finished", status: "ok", durationMs: 1840 };
 * ```
 */
export type TelemetryEvent = {
  event: string;
  status?: string;
  severity?: string;
  message?: string;
  durationMs?: number;
  metricName?: string;
  metricValue?: number;
  metricUnit?: string;
  tags?: Record<string, unknown>;
  metrics?: Record<string, unknown>;
  server?: Record<string, unknown>;
  telemetry?: Record<string, unknown>;
  /** When it happened. Now, unless given. */
  occurredAt?: Date;
  sourceId?: string;
  sourceType?: SourceType;
  service?: string;
};

/**
 * Sends events for one sender.
 * @example
 * ```ts no-run
 * import { type Telemetry } from "@johnmorrisdotca/sumilabu-client";
 *
 * export const failed = (telemetry: Telemetry, error: Error) => telemetry.send({ event: "import_failed", severity: "error", message: error.message });
 * ```
 */
export type Telemetry = {
  /** False when there is no key, so nothing will be sent. */
  readonly enabled: boolean;
  /** Sends one event. Never throws; answers whether the service took it. */
  send(event: TelemetryEvent): Promise<boolean>;
};

const TELEMETRY_URL = `${DEFAULT_URL}/api/v1/telemetry/events`;

/**
 * A sender of telemetry that cannot break its caller: it never throws, it gives up after 800 ms, and with no key it
 * sends nothing. Text longer than the service takes is cut, because the service refuses the whole event otherwise.
 * @param options Who is reporting, and the telemetry key.
 * @returns The sender.
 * @example
 * ```ts
 * import { createTelemetry } from "@johnmorrisdotca/sumilabu-client";
 *
 * const telemetry = createTelemetry({ project: "my-app", token: undefined, sourceId: "my-app-web" });
 * console.log(telemetry.enabled, await telemetry.send({ event: "import_finished" }));
 * ```
 */
export function createTelemetry(options: TelemetryOptions): Telemetry {
  const token = options.token?.trim() ?? "";
  const cut = (text: string | undefined, most: number) => text?.slice(0, most);
  return {
    enabled: token !== "",
    async send(event) {
      if (!token) return false;
      try {
        const response = await (options.fetch ?? globalThis.fetch)(options.url?.trim() || TELEMETRY_URL, {
          method: "POST",
          headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
          body: JSON.stringify({
            api_version: "v1",
            project_key: options.project,
            source_type: event.sourceType ?? options.sourceType ?? "server",
            source_id: cut(event.sourceId ?? options.sourceId, 128),
            display_name: cut(options.displayName, 160),
            environment: cut(options.environment, 80),
            host: cut(options.host, 256),
            service: cut(event.service ?? options.service, 128),
            event: cut(event.event, 128),
            status: cut(event.status, 64),
            severity: cut(event.severity, 64),
            message: cut(event.message, 4096),
            duration_ms: event.durationMs === undefined ? undefined : Math.max(0, Math.round(event.durationMs)),
            metric_name: cut(event.metricName, 128),
            metric_value: event.metricValue,
            metric_unit: cut(event.metricUnit, 64),
            tags: event.tags,
            metrics: event.metrics,
            server: event.server,
            telemetry: event.telemetry,
            occurred_at: (event.occurredAt ?? new Date()).toISOString(),
          }),
          cache: "no-store",
          signal: AbortSignal.timeout(options.timeoutMs ?? 800),
        });
        await response.body?.cancel();
        return response.ok;
      } catch {
        return false;
      }
    },
  };
}

/**
 * The sender named by the environment. `defaults` fills in what the environment leaves out.
 *
 * Reads `SUMILABU_INGEST_TOKEN`, `SUMILABU_TELEMETRY_URL`, `SUMILABU_PROJECT_KEY`, `SUMILABU_SOURCE_TYPE`,
 * `SUMILABU_SOURCE_ID`, `SUMILABU_DISPLAY_NAME` and `SUMILABU_SERVICE`; the environment's name comes from `VERCEL_ENV`
 * or `NODE_ENV`, and the host from `VERCEL_URL` or `HOSTNAME`.
 * @param defaults What to use where the environment says nothing.
 * @param env The values to read. `process.env` unless given.
 * @returns The sender.
 * @example
 * ```ts
 * import { telemetryFromEnv } from "@johnmorrisdotca/sumilabu-client";
 *
 * const telemetry = telemetryFromEnv({ project: "my-app", sourceId: "my-app-web" }, {});
 * console.log(telemetry.enabled);
 * ```
 */
export function telemetryFromEnv(defaults: Omit<TelemetryOptions, "token">, env: Record<string, string | undefined> = process.env): Telemetry {
  const read = (...names: string[]) => names.map((name) => env[name]?.trim()).find(Boolean);
  const type = read("SUMILABU_SOURCE_TYPE") as SourceType | undefined;
  return createTelemetry({
    ...defaults,
    token: read("SUMILABU_INGEST_TOKEN"),
    url: read("SUMILABU_TELEMETRY_URL") ?? defaults.url,
    project: read("SUMILABU_PROJECT_KEY") ?? defaults.project,
    sourceType: type && SOURCE_TYPES.includes(type) ? type : defaults.sourceType,
    sourceId: read("SUMILABU_SOURCE_ID") ?? defaults.sourceId,
    displayName: read("SUMILABU_DISPLAY_NAME") ?? defaults.displayName,
    service: read("SUMILABU_SERVICE") ?? defaults.service,
    environment: defaults.environment ?? read("VERCEL_ENV", "NODE_ENV"),
    host: defaults.host ?? read("VERCEL_URL", "HOSTNAME"),
  });
}
