---
title: "Telemetry"
section: how-to
order: 3
description: "Send what happened without ever slowing or breaking the app that sends it."
---

## Send an event

```ts no-run
import { telemetryFromEnv } from "@johnmorrisdotca/sumilabu-client";

const telemetry = telemetryFromEnv({
  project: "my-app",
  sourceId: "my-app-web",
  displayName: "My App",
});
await telemetry.send({ event: "import_finished", status: "ok", durationMs: 1840, metrics: { rows: 312 } });
```

`send` answers `true` when the service took the event and `false` when it did not. It never throws. It waits 0.8 seconds at most (`timeoutMs` changes that), and text that is too long for the service is cut rather than losing the event.

The telemetry key is not the board's key. Without one, `enabled` is `false` and nothing is sent, which is what you want on a developer's machine.

## On a serverless host

A function may stop as soon as it has answered, and take an event still on its way with it. Wait for `send`, or give it to the host to finish. In Next.js that is `after`:

```ts no-check
import { after } from "next/server";
import { telemetryFromEnv } from "@johnmorrisdotca/sumilabu-client";

const telemetry = telemetryFromEnv({ project: "my-app", sourceId: "my-app-web" });

export async function POST() {
  after(() => telemetry.send({ event: "form_sent", status: "ok" }));
  return Response.json({ ok: true });
}
```

## From the environment

`telemetryFromEnv` reads these, and your code gives the rest:

| Name | What it is |
|---|---|
| `SUMILABU_INGEST_TOKEN` | The telemetry key. |
| `SUMILABU_TELEMETRY_URL` | The whole address to post to, if not the usual one. |
| `SUMILABU_PROJECT_KEY` | The project. |
| `SUMILABU_SOURCE_ID`, `SUMILABU_SOURCE_TYPE` | This sender's name, and its kind: `app`, `server`, `job`, `deploy`, `device` or `service`. |
| `SUMILABU_DISPLAY_NAME`, `SUMILABU_SERVICE` | The name people see, and the part of the app. |

## Send little

Each event is a stored row. Send what you will look at: a job that finished, a failure, a heartbeat every 15 minutes. Do not send one for every request.
