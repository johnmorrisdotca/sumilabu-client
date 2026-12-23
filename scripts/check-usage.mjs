// Packs the package as npm would, puts it in an empty project, and runs, type-checks or calls every example and the command against a board in memory.
import assert from "node:assert/strict";
import { execFile, execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import process from "node:process";
import { promisify } from "node:util";
import { build } from "esbuild";

const run = promisify(execFile);
const root = process.cwd();
const project = mkdtempSync(join(tmpdir(), "sumilabu-client-usage-"));
const home = join(project, "node_modules", "@johnmorrisdotca", "sumilabu-client");

try {
  const [{ filename }] = JSON.parse(execFileSync("npm", ["pack", "--json", "--ignore-scripts", "--pack-destination", project], { encoding: "utf8" }));
  mkdirSync(home, { recursive: true });
  execFileSync("tar", ["-xzf", join(project, filename), "-C", home, "--strip-components=1"]);
  cpSync("examples", join(project, "examples"), { recursive: true });
  mkdirSync(join(project, "node_modules", "@types"));
  symlinkSync(resolve("node_modules/@types/node"), join(project, "node_modules", "@types", "node"));
  writeFileSync(join(project, "package.json"), '{ "type": "module" }');

  await build({ entryPoints: ["test/memoryBoard.ts"], bundle: true, format: "esm", platform: "node", outfile: join(project, "memoryBoard.js"), logLevel: "warning" });
  const { memoryBoard } = await import(join(project, "memoryBoard.js"));
  const board = memoryBoard({ project: "my-app", token: "usage-key" });
  const events = [];
  const server = createServer(async (request, response) => {
    const parts = [];
    for await (const part of request) parts.push(part);
    const body = Buffer.concat(parts).toString() || undefined;
    if (request.url === "/telemetry") {
      events.push(JSON.parse(body));
      return response.end("{}");
    }
    const answer = await board.fetch(`http://localhost${request.url}`, { method: request.method, headers: request.headers, body });
    response.writeHead(answer.status, Object.fromEntries(answer.headers)).end(Buffer.from(await answer.arrayBuffer()));
  });
  await new Promise((ready) => server.listen(0, "127.0.0.1", ready));
  const at = `http://127.0.0.1:${server.address().port}`;
  const env = { PATH: process.env.PATH, HOME: project, SUMILABU_BOARD_TOKEN: "usage-key", SUMILABU_BOARD_URL: at, SUMILABU_INGEST_TOKEN: "usage-key", SUMILABU_TELEMETRY_URL: `${at}/telemetry` };
  const node = async (...args) => (await run(process.execPath, args, { cwd: project, env })).stdout.trim();

  assert.equal(await node("examples/node/board.mjs"), `MY-APP-1 is yours\n${board.requests.at(-1).path.split("/").at(-1)} is held by Ann.`);
  console.log("ok   examples/node/board.mjs");
  assert.equal(await node("examples/node/telemetry.mjs"), "sent");
  assert.equal(events[0].event, "import_finished");
  console.log("ok   examples/node/telemetry.mjs");
  assert.match(await node(join(home, "dist", "cli.js"), "--board", "my-app"), /^0 waiting, 1 in progress/);
  console.log("ok   sumilabu-task");
  server.close();

  for (const module of ["nodenext", "bundler"]) {
    const kind = module === "bundler" ? ["--module", "esnext", "--moduleResolution", "bundler"] : ["--module", "nodenext"];
    await run(join(root, "node_modules/.bin/tsc"), ["--noEmit", "--strict", "--target", "es2022", "--types", "node", ...kind, "examples/typescript/index.ts"], { cwd: project });
    console.log(`ok   examples/typescript/index.ts (${module})`);
  }
} catch (error) {
  console.error(error.stdout || error);
  process.exitCode = 1;
} finally {
  rmSync(project, { recursive: true, force: true });
}
