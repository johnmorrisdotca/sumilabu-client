import { telemetryFromEnv } from "@johnmorrisdotca/sumilabu-client";

const telemetry = telemetryFromEnv({ project: "my-app", sourceId: "my-app-job", sourceType: "job" });
const taken = await telemetry.send({ event: "import_finished", status: "ok", durationMs: 1840 });
console.log(taken ? "sent" : "not sent");
