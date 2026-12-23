import type { Ticket, TicketDetail, TicketEffort, TicketKind, TicketMoveTarget, TicketPriority, TicketStatus } from "./rules.js";

/**
 * Where the board is unless `url` says otherwise.
 * @example
 * ```ts
 * import { DEFAULT_URL } from "@johnmorrisdotca/sumilabu-client";
 *
 * console.log(DEFAULT_URL);
 * ```
 */
export const DEFAULT_URL = "https://api.sumilabu.com";

/**
 * The last answer to one read, kept so that an unchanged board can answer 304 with no body.
 * @example
 * ```ts
 * import { type ReadCacheEntry } from "@johnmorrisdotca/sumilabu-client";
 *
 * const entry: ReadCacheEntry = { etag: '"1"', body: { ok: true, tickets: [] } };
 * console.log(entry.etag);
 * ```
 */
export type ReadCacheEntry = { etag: string; body: unknown };

/**
 * Somewhere to keep answers. The board's key is never given to it. `diskCache` in `/node` is one.
 * @example
 * ```ts no-run
 * import { type ReadCache, type ReadCacheEntry } from "@johnmorrisdotca/sumilabu-client";
 *
 * const kept = new Map<string, ReadCacheEntry>();
 * export const cache: ReadCache = {
 *   get: (project, url) => kept.get(`${project} ${url}`) ?? null,
 *   put: (project, url, entry) => void kept.set(`${project} ${url}`, entry),
 * };
 * ```
 */
export type ReadCache = {
  get(project: string, url: string): ReadCacheEntry | null;
  put(project: string, url: string, entry: ReadCacheEntry): void;
};

/**
 * What `createBoard` takes.
 * @example
 * ```ts no-run
 * import { type BoardOptions } from "@johnmorrisdotca/sumilabu-client";
 *
 * export const options: BoardOptions = { project: "my-app", token: "the key", timeoutMs: 5000 };
 * ```
 */
export type BoardOptions = {
  /** The project's key on the board, such as `my-app`. */
  project: string;
  /** The project's board key. Keep it on a server: it can write to the board. */
  token: string;
  /** The service's address. `https://api.sumilabu.com` unless given. */
  url?: string;
  /** How long one call may take, in milliseconds. 10,000 unless given. */
  timeoutMs?: number;
  /** Keeps answers between reads. None unless given. */
  cache?: ReadCache | null;
  /** The `fetch` to call. The global one unless given. */
  fetch?: typeof globalThis.fetch;
};

/**
 * The board could not be asked, or its answer could not be used. `status` is 0 when there was no answer.
 * @param message What went wrong, in words.
 * @param status The HTTP status, or 0 when there was no answer.
 * @param options `cause`, when another error is behind it.
 * @example
 * ```ts no-run
 * import { BoardError, createBoard } from "@johnmorrisdotca/sumilabu-client";
 *
 * const board = createBoard({ project: "my-app", token: "the key" });
 * try {
 *   await board.list();
 * } catch (error) {
 *   if (error instanceof BoardError && error.status === 0) console.log("The board did not answer.");
 * }
 * ```
 */
export class BoardError extends Error {
  override readonly name = "BoardError";
  readonly status: number;
  constructor(message: string, status: number, options?: ErrorOptions) {
    super(message, options);
    this.status = status;
  }
}

/**
 * Why the board said no. `invalid` covers its limits and anything it could not read; `problems` says what in words.
 * @example
 * ```ts no-run
 * import { type RefusalReason } from "@johnmorrisdotca/sumilabu-client";
 *
 * export const isSomebodys = (reason: RefusalReason) => reason === "held";
 * ```
 */
export type RefusalReason = "missing" | "illegal" | "held" | "done" | "keyTaken" | "notDone" | "alreadyStamped" | "invalid";

/**
 * A write the board refused. Nothing was changed.
 * @example
 * ```ts no-run
 * import { type Refusal } from "@johnmorrisdotca/sumilabu-client";
 *
 * export const say = (refusal: Refusal) => refusal.problems.join(" ");
 * ```
 */
export type Refusal = {
  ok: false;
  reason: RefusalReason;
  /** Why, in sentences a person can act on. Never empty. */
  problems: string[];
  /** Who holds the ticket, when `reason` is `held`. */
  heldBy: string | null;
  /** The ticket as it stands, when the board sent it. */
  ticket: Ticket | null;
};

/**
 * What a write came to: `ok: true` with its result, or a `Refusal`.
 * @example
 * ```ts no-run
 * import { type Outcome, type Ticket } from "@johnmorrisdotca/sumilabu-client";
 *
 * export const titleOf = (outcome: Outcome<{ ticket: Ticket }>) => (outcome.ok ? outcome.ticket.title : outcome.problems[0]);
 * ```
 */
export type Outcome<T> = ({ ok: true } & T) | Refusal;

/**
 * A new ticket.
 * @example
 * ```ts no-run
 * import { type TicketDraft } from "@johnmorrisdotca/sumilabu-client";
 *
 * export const draft: TicketDraft = { title: "Show the date on the clock", kind: "feature", key: "clock-date" };
 * ```
 */
export type TicketDraft = {
  title: string;
  detail?: string | null;
  area?: string | null;
  kind?: TicketKind;
  askedBy?: string | null;
  /** A name to cite the ticket by, unique in the project and never changed. */
  key?: string | null;
};

/**
 * What `update` may change. A field left out stays as it is; `null` clears it.
 * @example
 * ```ts no-run
 * import { type TicketChange } from "@johnmorrisdotca/sumilabu-client";
 *
 * export const change: TicketChange = { status: "open", priority: "high", detail: null };
 * ```
 */
export type TicketChange = {
  status?: TicketMoveTarget;
  title?: string;
  detail?: string | null;
  area?: string | null;
  askedBy?: string | null;
  kind?: TicketKind;
  priority?: TicketPriority | null;
  effort?: TicketEffort | null;
  /** The ticket to sit under, by id or short id. */
  parentId?: string | null;
};

/**
 * The release that carried a ticket.
 * @example
 * ```ts no-run
 * import { type Release } from "@johnmorrisdotca/sumilabu-client";
 *
 * export const release: Release = { version: "1.4.0", entryId: "a1b2c3d" };
 * ```
 */
export type Release = { version: string; entryId?: string | null; releasedAt?: Date };

/**
 * A note on a ticket. Notes are added and never changed.
 * @example
 * ```ts no-run
 * import { type TicketNote } from "@johnmorrisdotca/sumilabu-client";
 *
 * export const line = (note: TicketNote) => `${note.by}: ${note.body}`;
 * ```
 */
export type TicketNote = { id: string; ticketId: string; body: string; by: string | null; createdAt: string };

/**
 * One change to a ticket's title or detail, with the words it replaced.
 * @example
 * ```ts no-run
 * import { type TicketEdit } from "@johnmorrisdotca/sumilabu-client";
 *
 * export const line = (edit: TicketEdit) => `${edit.field} was ${edit.oldValue}`;
 * ```
 */
export type TicketEdit = { id: string; field: string; oldValue: string | null; newValue: string | null; editedBy: string | null; editedAt: string };

/**
 * A picture on a ticket, without its bytes.
 * @example
 * ```ts no-run
 * import { type TicketImage } from "@johnmorrisdotca/sumilabu-client";
 *
 * export const size = (image: TicketImage) => `${Math.ceil(image.byteSize / 1024)} KB`;
 * ```
 */
export type TicketImage = { id: string; ticketId: string; contentType: string; byteSize: number; addedBy: string | null; createdAt: string };

/**
 * One row of `importTickets`: a whole ticket with its own id and dates.
 * @example
 * ```ts no-run
 * import { type TicketImport } from "@johnmorrisdotca/sumilabu-client";
 *
 * export const row: TicketImport = {
 *   id: "old-12", title: "Brought from the old list", kind: "chore", status: "open",
 *   createdAt: "2026-01-01T00:00:00Z", movedAt: "2026-01-01T00:00:00Z",
 * };
 * ```
 */
export type TicketImport = Pick<Ticket, "id" | "title" | "kind" | "status" | "createdAt" | "movedAt"> &
  Partial<Pick<Ticket, "key" | "detail" | "area" | "priority" | "effort" | "askedBy" | "claimedBy" | "claimedAt" | "releasedIn" | "releasedEntry" | "releasedAt">>;

/**
 * A project's board. Every `id` may be the whole id or the short one (`DEMO-12`), and every write names who made it.
 * @example
 * ```ts no-run
 * import { type Board } from "@johnmorrisdotca/sumilabu-client";
 *
 * export const waiting = async (board: Board) => (await board.list({ status: ["open"] })).length;
 * ```
 */
export type Board = {
  readonly project: string;
  /** The service's host, to say where a write went. */
  readonly host: string;
  /** Every ticket, or only those named. `unfinished` is everything not done or dropped, lapsed claims included. */
  list(filter?: { unfinished?: boolean; status?: readonly TicketStatus[] }): Promise<Ticket[]>;
  get(id: string): Promise<TicketDetail | null>;
  getByKey(key: string): Promise<Ticket | null>;
  create(draft: TicketDraft, actor: string | null): Promise<Outcome<{ ticket: Ticket }>>;
  /** Moves, rewords, grades or re-parents a ticket in one write. Only a grade may have no actor. */
  update(id: string, change: TicketChange, actor: string | null): Promise<Outcome<{ ticket: Ticket }>>;
  /** Takes a ticket for six hours. A claim you already hold is fine, and one that has lapsed is taken over. */
  claim(id: string, actor: string): Promise<Outcome<{ ticket: Ticket }>>;
  /** Marks a ticket done with the release that carried it: the only way to `done`. */
  ship(id: string, release: Release, actor: string): Promise<Outcome<{ ticket: Ticket }>>;
  /** Takes back a release that never went out. */
  unship(id: string, reason: string, actor: string): Promise<Outcome<{ ticket: Ticket }>>;
  /** Records the release of a ticket that was already done without one. */
  stamp(id: string, release: Release & { releasedAt: Date }, actor: string): Promise<Outcome<{ ticket: Ticket }>>;
  notes(id: string): Promise<TicketNote[] | null>;
  addNote(id: string, note: string, actor: string): Promise<Outcome<{ note: TicketNote }>>;
  history(id: string): Promise<TicketEdit[] | null>;
  /** Links two tickets, both ways. `changed` is false when they already were. */
  relate(id: string, otherId: string, actor: string): Promise<Outcome<{ changed: boolean; related: string[] }>>;
  unrelate(id: string, otherId: string, actor: string): Promise<Outcome<{ changed: boolean; related: string[] }>>;
  images(id: string): Promise<TicketImage[] | null>;
  image(id: string, imageId: string): Promise<{ contentType: string; bytes: Uint8Array } | null>;
  /** Adds a JPEG, PNG or WebP of at most 512 KB. */
  addImage(id: string, bytes: Uint8Array, actor: string): Promise<Outcome<{ image: TicketImage }>>;
  /** Brings tickets over with their ids and dates, at most 1,000 a call. Safe to run again. */
  importTickets(rows: readonly TicketImport[], actor: string): Promise<Outcome<{ imported: number }>>;
};

type Json = Record<string, unknown>;
type Answer = { status: number; body: Json };

const REASONS: Record<string, RefusalReason> = {
  missing: "missing",
  illegal: "illegal",
  held: "held",
  done: "done",
  key_taken: "keyTaken",
  notDone: "notDone",
  alreadyStamped: "alreadyStamped",
};

function refusal(id: string | null, { status, body }: Answer): Refusal {
  const ticket = (body.ticket as Ticket | null | undefined) ?? null;
  const heldBy = (body.heldBy as string | null | undefined) ?? null;
  const reason = REASONS[String(body.error)] ?? "invalid";
  const details = ((body.details as { path?: unknown[]; message?: string }[] | undefined) ?? []).map((one) => [one.path?.join("."), one.message].filter(Boolean).join(": "));
  const said: Record<RefusalReason, string> = {
    missing: `There is no ticket ${id}.`,
    illegal: ticket ? `${id} is ${ticket.status}; the board does not allow that from there.` : `The board does not allow that move for ${id}.`,
    held: `${id} is held by ${heldBy ?? "somebody else"}.`,
    done: `${id} is done, so that part of it is frozen with its release.`,
    keyTaken: "Another ticket already has that key.",
    notDone: `${id} is not done, so it has no release to record.`,
    alreadyStamped: `${id} already has a release recorded.`,
    invalid: body.error === "actor_required" ? "Say who is writing: the board takes no anonymous change." : `The board refused that: ${String(body.error ?? status)}.`,
  };
  const problems = (body.problems as string[] | undefined) ?? (details.length > 0 ? details : [said[reason]]);
  return { ok: false, reason, problems, heldBy: reason === "held" ? heldBy : null, ticket };
}

function baseUrl(given: string | undefined): URL {
  const url = new URL(given?.trim() || DEFAULT_URL);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (url.protocol !== "https:" && !(local && url.protocol === "http:")) throw new TypeError("The board's address must start with https://, or its key would travel in the open.");
  return url;
}

/**
 * A client for one project's board.
 *
 * Reads answer `null` for a ticket that is not there. Writes answer `{ ok: true, … }` or a `Refusal` that says why.
 * Anything else (no answer, a wrong key, a server fault) throws a `BoardError`.
 * @param options Whose board it is, and its key.
 * @returns The board.
 * @example
 * ```ts no-run
 * import { createBoard } from "@johnmorrisdotca/sumilabu-client";
 *
 * const board = createBoard({ project: "my-app", token: "the key" });
 * console.log((await board.list({ unfinished: true })).length);
 * ```
 */
export function createBoard(options: BoardOptions): Board {
  const { project, timeoutMs = 10_000, cache = null } = options;
  const token = options.token.trim();
  if (!project) throw new TypeError("Name the project whose board this is.");
  if (!token) throw new TypeError(`The board of ${project} needs its key.`);
  const base = baseUrl(options.url);
  const root = `${base.href.replace(/\/+$/, "")}/api/v1/projects/${encodeURIComponent(project)}/tickets`;

  async function send(path: string, init: RequestInit = {}, wait = timeoutMs): Promise<{ response: Response; bytes: Uint8Array }> {
    try {
      const response = await (options.fetch ?? globalThis.fetch)(root + path, {
        ...init,
        headers: { authorization: `Bearer ${token}`, ...(init.headers as Record<string, string>) },
        cache: "no-store",
        signal: AbortSignal.timeout(wait),
      });
      const bytes = new Uint8Array(await response.arrayBuffer());
      if (response.status === 401) throw new BoardError(`${base.host} refused the board key of ${project}.`, 401);
      if (response.status >= 500) throw new BoardError(`${base.host} answered ${response.status}.`, response.status);
      return { response, bytes };
    } catch (error) {
      if (error instanceof BoardError) throw error;
      const late = error instanceof Error && error.name === "TimeoutError";
      throw new BoardError(late ? `${base.host} did not answer within ${wait / 1000} seconds.` : `${base.host} could not be reached.`, 0, { cause: error });
    }
  }

  function parse(status: number, bytes: Uint8Array): Answer {
    try {
      return { status, body: JSON.parse(new TextDecoder().decode(bytes)) as Json };
    } catch (error) {
      throw new BoardError(`${base.host} answered ${status} with something that is not JSON.`, status, { cause: error });
    }
  }

  async function read(path: string): Promise<Json | null> {
    const address = root + path;
    const saved = cache?.get(project, address) ?? null;
    const { response, bytes } = await send(path, { headers: { accept: "application/json", ...(saved ? { "if-none-match": saved.etag } : {}) } });
    if (response.status === 304 && saved) return saved.body as Json;
    const { status, body } = parse(response.status, bytes);
    if (status === 404 && body.error === "missing") return null;
    if (status !== 200) throw new BoardError(refusal(null, { status, body }).problems.join(" "), status);
    const etag = response.headers.get("etag");
    if (etag) cache?.put(project, address, { etag, body });
    return body;
  }

  async function write(method: string, path: string, actor: string | null, body?: unknown, wait?: number): Promise<Answer> {
    if (actor && !/^[\x20-\x7e\xa0-\xff]{1,80}$/.test(actor)) throw new TypeError("The name of who is writing travels in a header: use at most 80 plain Latin letters, digits and signs.");
    const { response, bytes } = await send(
      path,
      {
        method,
        headers: { accept: "application/json", ...(actor ? { "x-board-actor": actor } : {}), ...(body === undefined ? {} : { "content-type": "application/json" }) },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      },
      wait,
    );
    const answer = parse(response.status, bytes);
    if (response.status === 404 && answer.body.error !== "missing") throw new BoardError(`${base.host} has no such address.`, 404);
    return answer;
  }

  const at = (id: string) => `/${encodeURIComponent(id.trim())}`;

  async function ticketWrite(method: string, id: string, path: string, actor: string | null, body: unknown): Promise<Outcome<{ ticket: Ticket }>> {
    const answer = await write(method, at(id) + path, actor, body);
    return answer.status === 200 ? { ok: true, ticket: answer.body.ticket as Ticket } : refusal(id, answer);
  }

  const update: Board["update"] = (id, change, actor) => ticketWrite("PATCH", id, "", actor, change);

  return {
    project,
    host: base.host,

    async list(filter = {}) {
      const query = filter.unfinished ? "?unfinished=1" : filter.status?.length ? `?status=${filter.status.join(",")}` : "";
      return ((await read(query))?.tickets as Ticket[] | undefined) ?? [];
    },

    async get(id) {
      return ((await read(at(id)))?.ticket as TicketDetail | undefined) ?? null;
    },

    async getByKey(key) {
      return ((await read(`?key=${encodeURIComponent(key)}`))?.ticket as Ticket | undefined) ?? null;
    },

    async create(draft, actor) {
      const answer = await write("POST", "", actor, draft);
      return answer.status === 201 ? { ok: true, ticket: answer.body.ticket as Ticket } : refusal(null, answer);
    },

    update,

    async claim(id, actor) {
      const first = await update(id, { status: "inProgress" }, actor);
      if (first.ok || first.reason !== "illegal" || first.ticket?.status !== "inProgress") return first;
      const { ticket } = first;
      if (ticket.heldNow && ticket.claimedBy === actor) return { ok: true, ticket };
      if (ticket.heldNow) return { ...first, reason: "held", heldBy: ticket.claimedBy, problems: [`${id} is held by ${ticket.claimedBy}.`] };
      const freed = await update(id, { status: "open" }, actor);
      return freed.ok ? update(id, { status: "inProgress" }, actor) : freed;
    },

    ship: (id, release, actor) =>
      ticketWrite("POST", id, "/ship", actor, { version: release.version, entryId: release.entryId ?? null, releasedAt: (release.releasedAt ?? new Date()).toISOString() }),

    unship: (id, reason, actor) => ticketWrite("POST", id, "/unship", actor, { reason }),

    stamp: (id, release, actor) => ticketWrite("POST", id, "/stamp", actor, { version: release.version, entryId: release.entryId ?? null, releasedAt: release.releasedAt.toISOString() }),

    async notes(id) {
      return ((await read(`${at(id)}/notes`))?.notes as TicketNote[] | undefined) ?? null;
    },

    async addNote(id, note, actor) {
      const answer = await write("POST", `${at(id)}/notes`, actor, { body: note });
      return answer.status === 201 ? { ok: true, note: answer.body.note as TicketNote } : refusal(id, answer);
    },

    async history(id) {
      return ((await read(`${at(id)}/history`))?.edits as TicketEdit[] | undefined) ?? null;
    },

    async relate(id, otherId, actor) {
      const answer = await write("POST", `${at(id)}/links`, actor, { otherId });
      return answer.status === 200 || answer.status === 201 ? { ok: true, changed: answer.body.created === true, related: answer.body.related as string[] } : refusal(id, answer);
    },

    async unrelate(id, otherId, actor) {
      const answer = await write("DELETE", `${at(id)}/links${at(otherId)}`, actor);
      return answer.status === 200 ? { ok: true, changed: answer.body.removed === true, related: answer.body.related as string[] } : refusal(id, answer);
    },

    async images(id) {
      return ((await read(`${at(id)}/images`))?.images as TicketImage[] | undefined) ?? null;
    },

    async image(id, imageId) {
      const { response, bytes } = await send(`${at(id)}/images${at(imageId)}`);
      if (response.status === 404) return null;
      if (response.status !== 200) throw new BoardError(`${base.host} answered ${response.status}.`, response.status);
      return { contentType: response.headers.get("content-type") ?? "application/octet-stream", bytes };
    },

    async addImage(id, bytes, actor) {
      const answer = await write("POST", `${at(id)}/images`, actor, { image: Buffer.from(bytes).toString("base64") });
      return answer.status === 201 ? { ok: true, image: answer.body.image as TicketImage } : refusal(id, answer);
    },

    async importTickets(rows, actor) {
      const answer = await write("POST", "/import", actor, { tickets: rows }, Math.max(timeoutMs, 120_000));
      return answer.status === 200 ? { ok: true, imported: answer.body.imported as number } : refusal(null, answer);
    },
  };
}

/**
 * The board named by the environment, or `null` when it holds no key.
 *
 * Reads `SUMILABU_BOARD_TOKEN`, and `SUMILABU_BOARD_URL` and `SUMILABU_BOARD_PROJECT` when they are set.
 * @param project The project, unless the environment names another.
 * @param options Anything `createBoard` takes, and `env` to read other values than `process.env`.
 * @returns The board, or `null` when there is no key.
 * @example
 * ```ts
 * import { boardFromEnv } from "@johnmorrisdotca/sumilabu-client";
 *
 * const board = boardFromEnv("my-app", { env: {} });
 * console.log(board === null ? "The board is not connected." : board.host);
 * ```
 */
export function boardFromEnv(project: string, options: Partial<BoardOptions> & { env?: Record<string, string | undefined> } = {}): Board | null {
  const { env = process.env, ...rest } = options;
  const token = env.SUMILABU_BOARD_TOKEN?.trim();
  if (!token) return null;
  return createBoard({ project: env.SUMILABU_BOARD_PROJECT?.trim() || project, token, url: env.SUMILABU_BOARD_URL, ...rest });
}
