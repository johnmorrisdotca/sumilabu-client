import { expect, test } from "vitest";
import { type TelemetryOptions, createTelemetry, telemetryFromEnv } from "../src/index.js";

function catching(status = 200) {
  const sent: { url: string; headers: Record<string, string>; body: Record<string, unknown> }[] = [];
  const fetch: typeof globalThis.fetch = async (url, init) => {
    sent.push({ url: String(url), headers: init?.headers as Record<string, string>, body: JSON.parse(String(init?.body)) });
    return new Response("{}", { status });
  };
  return { sent, fetch };
}

const sender = (more: Partial<TelemetryOptions> = {}) => createTelemetry({ project: "demo", token: "k", sourceId: "demo-web", ...more });

test("an event is sent in the service's own words", async () => {
  const { sent, fetch } = catching();
  const telemetry = sender({ fetch, displayName: "Demo", environment: "production", host: "web-1", service: "api" });
  expect(await telemetry.send({ event: "import_finished", status: "ok", durationMs: 12.6, metrics: { rows: 3 }, occurredAt: new Date("2026-12-23T00:00:00Z") })).toBe(true);
  expect(sent).toEqual([
    {
      url: "https://api.sumilabu.com/api/v1/telemetry/events",
      headers: { "content-type": "application/json", authorization: "Bearer k" },
      body: {
        api_version: "v1", project_key: "demo", source_type: "server", source_id: "demo-web", display_name: "Demo", environment: "production", host: "web-1", service: "api",
        event: "import_finished", status: "ok", duration_ms: 13, metrics: { rows: 3 }, occurred_at: "2026-12-23T00:00:00.000Z",
      },
    },
  ]);
});

test("text the service would refuse is cut", async () => {
  const { sent, fetch } = catching();
  await sender({ fetch }).send({ event: "e".repeat(200), message: "m".repeat(5000), durationMs: -4 });
  expect(sent[0]?.body).toMatchObject({ event: "e".repeat(128), message: "m".repeat(4096), duration_ms: 0 });
});

test("nothing is sent without a key", async () => {
  const { sent, fetch } = catching();
  const telemetry = sender({ fetch, token: "  " });
  expect(telemetry.enabled).toBe(false);
  expect(await telemetry.send({ event: "x" })).toBe(false);
  expect(sent).toEqual([]);
});

test("a refusal, a fault, silence and an event that cannot be written never throw", async () => {
  expect(await sender({ fetch: catching(401).fetch }).send({ event: "x" })).toBe(false);
  expect(await sender({ fetch: () => Promise.reject(new Error("down")) }).send({ event: "x" })).toBe(false);
  expect(await sender({ timeoutMs: 20, fetch: (_url, init) => new Promise((_yes, no) => init?.signal?.addEventListener("abort", () => no(init.signal?.reason))) }).send({ event: "x" })).toBe(false);
  const loop: Record<string, unknown> = {};
  loop.self = loop;
  expect(await sender({ fetch: catching().fetch }).send({ event: "x", tags: loop })).toBe(false);
});

test("the environment fills in the sender, over the defaults", async () => {
  const { sent, fetch } = catching();
  const defaults = { project: "demo", sourceId: "demo-web", displayName: "Demo", fetch };
  expect(telemetryFromEnv(defaults, {}).enabled).toBe(false);
  await telemetryFromEnv(defaults, { SUMILABU_INGEST_TOKEN: "k", VERCEL_ENV: "preview", HOSTNAME: "mac", SUMILABU_SOURCE_TYPE: "nonsense" }).send({ event: "x" });
  await telemetryFromEnv(defaults, { SUMILABU_INGEST_TOKEN: "k", SUMILABU_PROJECT_KEY: "other", SUMILABU_SOURCE_ID: "job-1", SUMILABU_SOURCE_TYPE: "job", SUMILABU_TELEMETRY_URL: "https://t.example.com/in" }).send({ event: "y" });
  expect(sent[0]?.body).toMatchObject({ project_key: "demo", source_id: "demo-web", display_name: "Demo", environment: "preview", host: "mac", source_type: "server" });
  expect(sent[1]).toMatchObject({ url: "https://t.example.com/in", body: { project_key: "other", source_id: "job-1", source_type: "job" } });
});
