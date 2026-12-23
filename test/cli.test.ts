import { execFile } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { type Server, createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, expect, test } from "vitest";
import { memoryBoard } from "./memoryBoard.js";

const board = memoryBoard();
const other = memoryBoard({ project: "other", token: "other-key" });
const stats = memoryBoard({ project: "demo-stats", prefix: "DS" });
const home = mkdtempSync(join(tmpdir(), "sumilabu-client-cli-"));
let server: Server;
let url: string;

beforeAll(async () => {
  mkdirSync(join(home, "keys"));
  writeFileSync(join(home, "keys", "other"), "other-key\n");
  server = createServer(async (request, response) => {
    const parts: Buffer[] = [];
    for await (const part of request) parts.push(part as Buffer);
    const target = request.url?.includes("/projects/other/") ? other : request.url?.includes("/projects/demo-stats/") ? stats : board;
    const answer = await target.fetch(`http://localhost${request.url}`, { method: request.method, headers: request.headers as Record<string, string>, body: Buffer.concat(parts).toString() || undefined });
    response.writeHead(answer.status, Object.fromEntries(answer.headers));
    response.end(Buffer.from(await answer.arrayBuffer()));
  });
  await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready));
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => server.close());

const run = (...args: string[]) =>
  new Promise<{ code: number; out: string; err: string }>((resolve) => {
    const env = { PATH: process.env.PATH, HOME: home, SUMILABU_BOARD_TOKEN: "demo-key", SUMILABU_BOARD_URL: url, SUMILABU_BOARD_KEY_DIR: join(home, "keys"), SUMILABU_BOARD_CACHE_DIR: join(home, "cache") };
    execFile(process.execPath, ["dist/cli.js", ...args], { env }, (error, out, err) => resolve({ code: typeof error?.code === "number" ? error.code : 0, out, err }));
  });
const demo = (...args: string[]) => run("--board", "demo", ...args);

test("a ticket's whole life, from a terminal", async () => {
  expect((await demo("add", "Show the date on the clock", "--detail", "In the corner.\nSmall.", "--bug", "--by", "Ann")).out).toMatch(/^added DEMO-1 \(ticket0001\) on 127\.0\.0\.1/);
  await demo("add", "The whole clock, front and back", "--by", "Ann");
  expect((await demo("claim", "DEMO-1", "Ann")).out).toMatch(/^DEMO-1 in progress, held by Ann/);
  expect(await demo("claim", "DEMO-1", "--by", "Ben")).toMatchObject({ code: 1, err: "DEMO-1 is held by Ann.\n" });
  await demo("grade", "DEMO-2", "--priority", "high", "--effort", "small");
  await demo("link", "DEMO-1", "--parent", "DEMO-2", "--by", "Ann");
  await demo("note", "DEMO-1", "Tried on a desk.", "--by", "Ben");
  const list = (await demo()).out;
  expect(list).toMatch(/^1 waiting, 1 in progress on 127\.0\.0\.1:\d+ \(demo\)\n\nDEMO-2 .*waiting .*P:high E:small .*The whole clock.*\n {4}DEMO-1 .*FIX .*held by Ann.*\n {8}In the corner\.\n {8}Small\./);
  const shown = (await demo("show", "DEMO-1")).out;
  expect(shown).toContain("parent:   DEMO-2");
  expect(shown).toContain("Tried on a desk.");
  expect((await demo("edit", "DEMO-1", "--detail", "At the top.", "--by", "Ann")).code).toBe(0);
  expect((await demo("history", "DEMO-1")).out).toContain("was: In the corner.");
  expect((await demo("done", "DEMO-1", "--version", "1.2.0", "--by", "Ann")).out).toMatch(/^DEMO-1 done in 1\.2\.0/);
  expect((await demo("undone", "DEMO-1", "--reason", "It never went out.", "--by", "Ann")).code).toBe(0);
  expect((await demo("drop", "DEMO-1", "--by", "Ann")).code).toBe(0);
  expect((await demo("reopen", "DEMO-1", "--by", "Ann")).out).toMatch(/reopened/);
  expect((await demo("link", "DEMO-1", "--related", "DEMO-2", "--by", "Ann")).out).toMatch(/is related to DEMO-2/);
  expect((await demo("link", "DEMO-1", "--related", "DEMO-2", "--remove", "--by", "Ann")).out).toMatch(/no longer related/);
});

test("a picture is attached", async () => {
  const file = join(home, "clock.png");
  writeFileSync(file, new Uint8Array([0x89, 0x50, 0x4e, 0x47]));
  expect((await demo("attach", "DEMO-2", file, "--by", "Ann")).out).toContain("added to DEMO-2");
  const [, saved] = (await demo("show", "DEMO-2")).out.match(/picture (\S+\.png) \(image\/png, 1 KB\)/) ?? [];
  expect(readFileSync(saved as string)).toEqual(readFileSync(file));
});

test("the spellings an app's own script had still work", async () => {
  const file = join(home, "clock.png");
  const added = (await demo("add", "Dim the screen at night", "--fix", "--key", "dim-at-night", "--image", file, "--by", "Ann")).out;
  expect(added).toMatch(/^added (DEMO-\d+) .*\n.*clock\.png added to \1/);
  expect((await demo("add", "Tidy the settings page", "--kind", "chore", "--by", "Ann")).code).toBe(0);
  expect((await demo()).out).toMatch(/CHORE .*Tidy the settings page/);
  expect((await demo("claim", "dim-at-night", "Ann")).out).toMatch(/^dim-at-night in progress/);
  expect((await demo("edit", "dim-at-night", "--append", "Tried at dusk.", "--by", "Ann")).out).toMatch(/^note added to dim-at-night/);
  expect((await demo("link", "dim-at-night", "--related", "DEMO-2", "--by", "Ann")).code).toBe(0);
  expect((await demo("ship", "dim-at-night", "--version", "1.3.0", "--by", "Ann")).out).toMatch(/^dim-at-night done in 1\.3\.0/);
  expect((await demo("claim", "no-such-key", "Ann")).code).toBe(1);
});

test("a ticket is not filed when its picture or its kind is wrong", async () => {
  const before = (await demo()).out;
  expect((await demo("add", "A picture that is not there", "--image", join(home, "none.png"), "--by", "Ann")).code).toBe(1);
  expect((await demo("add", "A picture from nobody", "--image", join(home, "clock.png"))).err).toContain("--by");
  expect((await demo("add", "Two kinds at once", "--bug", "--chore")).err).toContain("one kind");
  expect((await demo("add", "A kind of its own", "--kind", "wish")).err).toContain("feature, fix, chore");
  expect((await demo()).out).toBe(before);
});

test("a script can name a settings file and the project's areas", async () => {
  const file = join(home, "settings");
  writeFileSync(file, "SUMILABU_BOARD_DEV_TOKEN=dev-key\nSUMILABU_BOARD_TOKEN=not-this-one\n");
  expect((await demo("--env", file)).code).toBe(0);
  expect((await demo("--env", join(home, "not-there"))).code).toBe(0);
  await run("--board", "demo-dev", "--env", file);
  expect(board.requests.at(-1)?.headers.get("authorization")).toBe("Bearer dev-key");
  expect((await demo("--areas", "web,api", "add", "An area nobody has", "--area", "moon")).err).toContain("The areas are web, api.");
  expect((await demo("--areas", "web,api", "add", "An area we do have", "--area", "api")).code).toBe(0);
});

test("another board takes its own key, never this one's", async () => {
  expect((await run("--board", "demo", "--board", "other")).out).toMatch(/\(other\)/);
  expect(other.requests.at(-1)?.headers.get("authorization")).toBe("Bearer other-key");
  const nowhere = await run("--board", "demo", "--board", "no-key-for-this-one");
  expect(nowhere).toMatchObject({ code: 1, err: expect.stringContaining("There is no key for the board no-key-for-this-one.") });
  expect(nowhere.err + nowhere.out).not.toContain("demo-key");
});

test("mistakes are said in words", async () => {
  expect((await run()).err).toContain("Which board?");
  expect((await demo("drop", "DEMO-2")).err).toContain("--by");
  expect((await demo("shout")).err).toContain('no command "shout"');
  expect((await demo("add", "Short", "--by", "Ann")).err).toContain("at least 8 characters");
  expect((await demo("edit", "DEMO-2", "--titel", "A typing mistake", "--by", "Ann")).code).toBe(1);
  expect((await demo("grade", "DEMO-2", "--priority", "urgent")).err).toContain("high, normal, low or none");
  expect((await demo("show", "DEMO-9")).err).toBe("There is no ticket DEMO-9.\n");
  expect((await run("--help")).out).toContain("sumilabu-task --board <project>");
});

test("a short id works when its letters are not the project's name", async () => {
  const ask = (...args: string[]) => run("--board", "demo-stats", ...args);
  expect(await ask("add", "Count the launches", "--key", "launch-2", "--by", "Ann")).toMatchObject({ code: 0 });
  await ask("add", "Count the landings", "--by", "Ann");
  expect((await ask("show", "DS-1")).out).toContain("Count the launches");
  expect((await ask("show", "ds-2")).out).toContain("Count the landings");
  expect((await ask("show", "launch-2")).out).toContain("Count the launches");
  expect((await ask("done", "DS-2", "--version", "1.0.0", "--by", "Ann")).out).toMatch(/^DS-2 done in 1\.0\.0/);
  expect(await ask("show", "DS-9")).toMatchObject({ code: 1 });
});

test("a name with an accent arrives as it was written", async () => {
  expect((await demo("add", "Name the clock", "--by", "José")).out).toMatch(/^added DEMO-/);
  const id = /DEMO-\d+/.exec((await demo("add", "Paint the clock", "--by", "José")).out)?.[0] as string;
  expect((await demo("claim", id, "José")).out).toContain("held by José");
});
