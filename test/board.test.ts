import { expect, test } from "vitest";
import { type Refusal, BoardError, LEASE_MS, boardFromEnv, createBoard } from "../src/index.js";
import { memoryBoard } from "./memoryBoard.js";

function setUp(more: Partial<Parameters<typeof createBoard>[0]> = {}) {
  const server = memoryBoard();
  return { server, board: createBoard({ project: server.project, token: server.token, fetch: server.fetch, ...more }) };
}

async function made(board: ReturnType<typeof createBoard>, title = "Show the date on the clock") {
  const outcome = await board.create({ title }, "Ann");
  if (!outcome.ok) throw new Error(outcome.problems.join());
  return outcome.ticket;
}

const refused = (outcome: { ok: boolean }) => {
  expect(outcome.ok).toBe(false);
  return outcome as Refusal;
};

test("a ticket is filed, claimed, shipped and read back", async () => {
  const { server, board } = setUp();
  const ticket = await made(board);
  expect(ticket).toMatchObject({ shortId: "DEMO-1", status: "open", askedBy: "Ann", kind: "feature" });
  expect(await board.claim("demo-1", "Ann")).toMatchObject({ ok: true, ticket: { status: "inProgress", claimedBy: "Ann", heldNow: true } });
  expect(await board.ship(ticket.id, { version: "1.2.0", entryId: "abc1234" }, "Ann")).toMatchObject({ ok: true, ticket: { status: "done", releasedIn: "1.2.0", releasedEntry: "abc1234" } });
  expect(await board.list({ unfinished: true })).toEqual([]);
  expect((await board.list({ status: ["done"] })).map((one) => one.id)).toEqual([ticket.id]);
  expect(await board.list()).toHaveLength(1);
  expect(server.requests[0]?.headers.get("authorization")).toBe("Bearer demo-key");
  expect(server.requests[0]?.headers.get("x-board-actor")).toBe("Ann");
  expect(server.requests[0]?.path).toBe("/api/v1/projects/demo/tickets");
});

test("a claim that is live elsewhere is refused, your own is fine, and a lapsed one is taken over", async () => {
  const { server, board } = setUp();
  const { id } = await made(board);
  await board.claim(id, "Ann");
  expect(await board.claim(id, "Ann")).toMatchObject({ ok: true, ticket: { claimedBy: "Ann" } });
  expect(refused(await board.claim(id, "Ben"))).toMatchObject({ reason: "held", heldBy: "Ann", problems: [`${id} is held by Ann.`] });
  expect(refused(await board.update(id, { status: "open" }, "Ben"))).toMatchObject({ reason: "held", heldBy: "Ann" });
  const start = Date.now();
  server.clock.now = () => start + LEASE_MS + 60_000;
  expect(await board.claim(id, "Ben")).toMatchObject({ ok: true, ticket: { claimedBy: "Ben" } });
});

test("a dropped ticket cannot be claimed until it is reopened", async () => {
  const { board } = setUp();
  const { id } = await made(board);
  await board.update(id, { status: "dropped" }, "Ann");
  expect(refused(await board.claim(id, "Ann"))).toMatchObject({ reason: "illegal", ticket: { status: "dropped" }, problems: [`${id} is dropped; the board does not allow that from there.`] });
  expect(await board.update(id, { status: "open" }, "Ann")).toMatchObject({ ok: true, ticket: { status: "open" } });
});

test("words are revised with a history, and frozen once done", async () => {
  const { board } = setUp();
  const { id } = await made(board);
  expect(await board.update(id, { detail: "In the corner.", priority: "high", effort: "small" }, "Ann")).toMatchObject({ ok: true, ticket: { detail: "In the corner.", priority: "high" } });
  expect(await board.history(id)).toMatchObject([{ field: "detail", oldValue: null, newValue: "In the corner.", editedBy: "Ann" }]);
  expect(await board.update(id, { priority: null }, null)).toMatchObject({ ok: true, ticket: { priority: null, effort: "small" } });
  expect(refused(await board.update(id, { title: "Another title" }, null))).toMatchObject({ reason: "invalid", problems: ["Say who is writing: the board takes no anonymous change."] });
  expect(refused(await board.update(id, { title: "Short" }, "Ann"))).toMatchObject({ reason: "invalid", problems: ["Say what is wanted in at least 8 characters."] });
  await board.ship(id, { version: "1.0.0" }, "Ann");
  expect(refused(await board.update(id, { title: "Too late to say so" }, "Ann")).reason).toBe("done");
});

test("a release is taken back, recorded late, and refused in words", async () => {
  const { server, board } = setUp();
  const { id } = await made(board);
  expect(refused(await board.stamp(id, { version: "1", releasedAt: new Date() }, "Ann")).reason).toBe("notDone");
  expect(refused(await board.ship(id, { version: "v".repeat(41) }, "Ann"))).toMatchObject({ reason: "invalid", problems: ["version: Too long"] });
  await board.ship(id, { version: "1.0.0" }, "Ann");
  expect(refused(await board.stamp(id, { version: "1", releasedAt: new Date() }, "Ann")).reason).toBe("alreadyStamped");
  expect(await board.unship(id, "It never reached main.", "Ann")).toMatchObject({ ok: true, ticket: { status: "open", releasedIn: null } });
  await board.importTickets([{ id: "old1", title: "Closed by hand", kind: "fix", status: "done", createdAt: "2026-01-01T00:00:00Z", movedAt: "2026-01-02T00:00:00Z" }], "Ann");
  expect(await board.stamp("old1", { version: "0.9.0", releasedAt: new Date("2026-01-02T00:00:00Z") }, "Ann")).toMatchObject({ ok: true, ticket: { releasedIn: "0.9.0" } });
  expect(server.requests.at(-1)?.body).toEqual({ version: "0.9.0", entryId: null, releasedAt: "2026-01-02T00:00:00.000Z" });
});

test("notes, parents and links", async () => {
  const { board } = setUp();
  const parent = await made(board, "The whole clock");
  const child = await made(board, "The clock's face");
  expect(await board.addNote(child.id, "Drawn by hand.", "Ben")).toMatchObject({ ok: true, note: { body: "Drawn by hand.", by: "Ben" } });
  expect(refused(await board.addNote(child.id, "  ", "Ben")).reason).toBe("invalid");
  expect(await board.notes(child.id)).toHaveLength(1);
  expect(await board.update(child.id, { parentId: "DEMO-1" }, "Ann")).toMatchObject({ ok: true, ticket: { parentId: parent.id } });
  expect(refused(await board.update(child.id, { parentId: "DEMO-99" }, "Ann")).problems).toEqual(["The parent must be a ticket in this project."]);
  expect(await board.relate(child.id, parent.id, "Ann")).toEqual({ ok: true, changed: true, related: ["DEMO-1"] });
  expect(await board.relate(parent.id, child.id, "Ann")).toMatchObject({ changed: false });
  expect(await board.get("DEMO-1")).toMatchObject({ children: ["DEMO-2"], related: ["DEMO-2"], parent: null });
  expect(await board.unrelate(child.id, "DEMO-1", "Ann")).toEqual({ ok: true, changed: true, related: [] });
  expect(await board.unrelate(child.id, "DEMO-1", "Ann")).toMatchObject({ changed: false });
  expect(refused(await board.relate(child.id, "nobody", "Ann")).reason).toBe("invalid");
});

test("pictures go up and come back as they were", async () => {
  const { board } = setUp();
  const { id } = await made(board);
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 255]);
  const added = await board.addImage(id, png, "Ann");
  expect(added).toMatchObject({ ok: true, image: { contentType: "image/png", byteSize: 6 } });
  const [image] = (await board.images(id)) ?? [];
  expect(await board.image(id, image?.id ?? "")).toEqual({ contentType: "image/png", bytes: png });
  expect(await board.image(id, "nothing")).toBeNull();
  expect(refused(await board.addImage(id, new Uint8Array([1]), "Ann")).reason).toBe("invalid");
  await board.ship(id, { version: "1.0.0" }, "Ann");
  expect(refused(await board.addImage(id, png, "Ann")).reason).toBe("done");
});

test("a ticket that is not there reads as null, and a write says so", async () => {
  const { board } = setUp();
  expect(await board.get("DEMO-9")).toBeNull();
  expect(await board.getByKey("nobody")).toBeNull();
  expect(await board.notes("DEMO-9")).toBeNull();
  expect(await board.history("DEMO-9")).toBeNull();
  expect(await board.images("DEMO-9")).toBeNull();
  expect(refused(await board.claim("DEMO-9", "Ann"))).toMatchObject({ reason: "missing", problems: ["There is no ticket DEMO-9."] });
  expect(refused(await board.relate("DEMO-9", "DEMO-8", "Ann")).reason).toBe("missing");
  expect(refused(await board.unrelate("DEMO-9", "DEMO-8", "Ann")).reason).toBe("missing");
});

test("a key is found, and taken once", async () => {
  const { board } = setUp();
  await board.create({ title: "Show the date on the clock", key: "clock-date", kind: "chore" }, "Ann");
  expect(await board.getByKey("clock-date")).toMatchObject({ key: "clock-date", kind: "chore" });
  expect(refused(await board.create({ title: "Another with the same key", key: "clock-date" }, "Ann")).reason).toBe("keyTaken");
});

test("an unchanged board is answered from the cache, and a write renews it", async () => {
  const kept = new Map<string, { etag: string; body: unknown }>();
  const { server, board } = setUp({ cache: { get: (project, url) => kept.get(`${project} ${url}`) ?? null, put: (project, url, entry) => void kept.set(`${project} ${url}`, entry) } });
  await made(board);
  const first = await board.list();
  expect(await board.list()).toEqual(first);
  expect(server.requests.map((one) => one.status)).toEqual([201, 200, 304]);
  await board.claim("DEMO-1", "Ann");
  expect((await board.list())[0]?.status).toBe("inProgress");
  expect(server.requests.at(-1)?.status).toBe(200);
  expect(JSON.stringify([...kept])).not.toContain("demo-key");
});

test("a wrong key, a fault, a wrong address and silence are errors, not empty boards", async () => {
  const answering = (status: number, body: string) => setUp({ fetch: async () => new Response(body, { status }) }).board;
  await expect(setUp({ token: "wrong" }).board.list()).rejects.toMatchObject({ name: "BoardError", status: 401, message: "api.sumilabu.com refused the board key of demo." });
  await expect(answering(503, "").list()).rejects.toMatchObject({ status: 503 });
  await expect(answering(404, "<!doctype html>").get("DEMO-1")).rejects.toMatchObject({ status: 404 });
  await expect(answering(404, "{}").claim("DEMO-1", "Ann")).rejects.toMatchObject({ status: 404 });
  await expect(answering(400, '{"ok":false,"error":"invalid_status","details":[]}').list()).rejects.toBeInstanceOf(BoardError);
  await expect(setUp({ fetch: () => Promise.reject(new TypeError("fetch failed")) }).board.list()).rejects.toMatchObject({ status: 0, message: "api.sumilabu.com could not be reached." });
  const silent = setUp({ timeoutMs: 20, fetch: (_url, init) => new Promise((_yes, no) => init?.signal?.addEventListener("abort", () => no(init.signal?.reason))) }).board;
  await expect(silent.list()).rejects.toMatchObject({ status: 0, message: "api.sumilabu.com did not answer within 0.02 seconds." });
  await expect(answering(500, "").image("DEMO-1", "a")).rejects.toMatchObject({ status: 500 });
  await expect(answering(400, "").image("DEMO-1", "a")).rejects.toMatchObject({ status: 400 });
});

test("the key only travels over https, or to this computer", () => {
  const at = (url: string) => () => createBoard({ project: "demo", token: "k", url });
  expect(at("http://board.example.com")).toThrow(/https/);
  expect(at("http://localhost:6500")).not.toThrow();
  expect(at("http://localhost.example.com")).toThrow(/https/);
  expect(createBoard({ project: "demo", token: "k", url: "https://board.example.com/" }).host).toBe("board.example.com");
  expect(() => createBoard({ project: "", token: "k" })).toThrow(/project/);
  expect(() => createBoard({ project: "demo", token: " " })).toThrow(/key/);
});

test("a name that cannot travel in a header is refused before it is sent", async () => {
  const { server, board } = setUp();
  await expect(board.claim("DEMO-1", "山田")).rejects.toThrow(/plain Latin/);
  await expect(board.claim("DEMO-1", "a".repeat(81))).rejects.toThrow(/80/);
  expect(server.requests).toEqual([]);
});

test("the environment names the board, or there is none", () => {
  expect(boardFromEnv("demo", { env: {} })).toBeNull();
  expect(boardFromEnv("demo", { env: { SUMILABU_BOARD_TOKEN: "k", SUMILABU_BOARD_URL: "" } })).toMatchObject({ project: "demo", host: "api.sumilabu.com" });
  expect(boardFromEnv("demo", { env: { SUMILABU_BOARD_TOKEN: "k", SUMILABU_BOARD_PROJECT: "demo-dev", SUMILABU_BOARD_URL: "http://127.0.0.1:6500" } })).toMatchObject({ project: "demo-dev", host: "127.0.0.1:6500" });
});
