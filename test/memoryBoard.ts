import { LEASE_MS, type Ticket, type TicketStatus, noteProblems, ticketProblems } from "../src/rules.js";

type Row = Omit<Ticket, "heldNow">;

const MOVES: Record<TicketStatus, string[]> = { open: ["inProgress", "dropped"], inProgress: ["open", "dropped"], done: [], dropped: ["open"] };

/** A board in memory that answers as the real one does: the same addresses, statuses and refusals. */
export function memoryBoard(options: { project?: string; token?: string; prefix?: string } = {}) {
  const { project = "demo", token = "demo-key", prefix = project.toUpperCase() } = options;
  const rows: Row[] = [];
  const notes: { id: string; ticketId: string; body: string; by: string; createdAt: string }[] = [];
  const edits: { id: string; ticketId: string; field: string; oldValue: string | null; newValue: string | null; editedBy: string; editedAt: string }[] = [];
  const images: { id: string; ticketId: string; contentType: string; byteSize: number; addedBy: string; createdAt: string; bytes: Uint8Array }[] = [];
  const links = new Set<string>();
  const requests: { method: string; path: string; headers: Headers; status: number; body: unknown }[] = [];
  const clock = { now: () => Date.now() };
  let version = 0;

  const iso = () => new Date(clock.now()).toISOString();
  const live = (row: Row) => row.claimedBy !== null && row.claimedAt !== null && clock.now() - Date.parse(row.claimedAt) <= LEASE_MS;
  const view = (row: Row): Ticket => ({ ...row, heldNow: live(row) });
  const find = (id: string) => rows.find((row) => row.id === id || row.shortId === id.toUpperCase());
  const short = (id: string) => rows.find((row) => row.id === id)?.shortId ?? id;
  const relatedTo = (row: Row) => [...links].map((pair) => pair.split(" ")).filter((pair) => pair.includes(row.id)).map(([a, b]) => short((a === row.id ? b : a) as string));

  type Reply = { status: number; body?: unknown; headers?: Record<string, string> };
  const ok = (body: object, status = 200): Reply => ({ status, body: { ok: true, ...body } });
  const no = (status: number, error: string, more: object = {}): Reply => ({ status, body: { ok: false, error, ...more } });
  const words = (problems: string[]) => no(422, problems[0] as string, { problems });

  function move(row: Row, to: TicketStatus, actor: string): Reply | null {
    if (!MOVES[row.status].includes(to)) return no(409, "illegal", { heldBy: null, ticket: view(row) });
    if (live(row) && row.claimedBy !== actor) return no(409, "held", { heldBy: row.claimedBy, ticket: view(row) });
    Object.assign(row, { status: to, claimedBy: to === "inProgress" ? actor : null, claimedAt: to === "inProgress" ? iso() : null, movedAt: iso() });
    return null;
  }

  function patch(row: Row, body: Record<string, unknown>, actor: string | null): Reply {
    const revises = ["title", "detail", "area", "askedBy", "kind", "parentId"].filter((field) => body[field] !== undefined);
    if ((body.status !== undefined || revises.length > 0) && !actor) return no(400, "actor_required", { hint: "Send X-Board-Actor: <who>" });
    const problems = ticketProblems(body as { title?: string });
    if (problems.length > 0) return words(problems);
    if (revises.length > 0 && row.status === "done") return no(409, "done", { heldBy: null, ticket: view(row) });
    if (typeof body.parentId === "string") {
      const parent = find(body.parentId);
      if (!parent) return words(["The parent must be a ticket in this project."]);
      body.parentId = parent.id;
    }
    if (body.status !== undefined) {
      const refused = move(row, body.status as TicketStatus, actor as string);
      if (refused) return refused;
    }
    for (const field of ["title", "detail"] as const) {
      const next = body[field] === undefined ? row[field] : ((body[field] as string | null) ?? "").trim() || null;
      if (next !== row[field]) edits.push({ id: `edit${edits.length + 1}`, ticketId: row.id, field, oldValue: row[field], newValue: next, editedBy: actor as string, editedAt: iso() });
    }
    const { status: _status, ...rest } = body;
    Object.assign(row, rest, revises.some((field) => field !== "parentId") ? { editedBy: actor, editedAt: iso() } : {});
    return ok({ ticket: view(row) });
  }

  function answer(method: string, path: string, query: URLSearchParams, actor: string | null, body: Record<string, unknown>): Reply {
    const [id, part, other] = path.split("/").filter(Boolean).map(decodeURIComponent);
    if (id === undefined) {
      if (method === "GET") {
        const key = query.get("key");
        if (key !== null) {
          const row = rows.find((one) => one.key === key);
          return row ? ok({ ticket: view(row) }) : no(404, "missing");
        }
        const wanted = query.get("unfinished") === "1" ? ["open", "inProgress"] : (query.get("status")?.split(",") ?? Object.keys(MOVES));
        const bad = wanted.filter((status) => !(status in MOVES));
        return bad.length > 0 ? no(400, "invalid_status", { details: bad }) : ok({ tickets: rows.filter((row) => wanted.includes(row.status)).map(view) });
      }
      const draft = body as { title: string; detail?: string | null; key?: string | null; area?: string | null; kind?: Ticket["kind"]; askedBy?: string | null };
      const problems = ticketProblems(draft);
      if (problems.length > 0) return words(problems);
      const holder = draft.key ? rows.find((row) => row.key === draft.key) : undefined;
      if (holder) return no(409, "key_taken", { problems: [`The key ${draft.key} already belongs to ticket ${holder.id} in this project.`], ticketId: holder.id });
      const seq = rows.length + 1;
      const row: Row = {
        id: `ticket${String(seq).padStart(4, "0")}`, projectKey: project, key: draft.key ?? null, seq, shortId: `${prefix}-${seq}`, parentId: null,
        title: draft.title.trim(), detail: draft.detail?.trim() || null, area: draft.area ?? null, kind: draft.kind ?? "feature", status: "open", priority: null, effort: null,
        askedBy: draft.askedBy ?? actor, claimedBy: null, claimedAt: null, releasedIn: null, releasedEntry: null, releasedAt: null, editedBy: null, editedAt: null, createdAt: iso(), movedAt: iso(),
      };
      rows.push(row);
      return ok({ ticket: view(row) }, 201);
    }
    if (id === "import") {
      const incoming = body.tickets as Row[];
      for (const row of incoming) rows.push({ ...row, projectKey: project, seq: rows.length + 1, shortId: `${prefix}-${rows.length + 1}` });
      return ok({ imported: incoming.length });
    }
    const row = find(id);
    if (!row) return no(404, "missing");
    if (method !== "GET" && part !== undefined && !actor) return no(400, "actor_required", { hint: "Send X-Board-Actor: <who>" });
    const by = actor as string;
    if (part === undefined) {
      if (method === "PATCH") return patch(row, body, actor);
      return ok({ ticket: { ...view(row), parent: row.parentId && short(row.parentId), children: rows.filter((one) => one.parentId === row.id).map((one) => one.shortId), related: relatedTo(row) } });
    }
    if (part === "notes") {
      if (method === "GET") return ok({ notes: notes.filter((note) => note.ticketId === row.id) });
      const problems = noteProblems(String(body.body));
      if (problems.length > 0) return words(problems);
      const note = { id: `note${notes.length + 1}`, ticketId: row.id, body: String(body.body).trim(), by, createdAt: iso() };
      notes.push(note);
      return ok({ note }, 201);
    }
    if (part === "history") return ok({ edits: edits.filter((edit) => edit.ticketId === row.id) });
    if (part === "ship") {
      if (String(body.version).length > 40) return no(400, "invalid_payload", { details: [{ path: ["version"], message: "Too long" }] });
      if (row.status !== "open" && row.status !== "inProgress") return no(409, "illegal", { heldBy: null, ticket: view(row) });
      if (live(row) && row.claimedBy !== by) return no(409, "held", { heldBy: row.claimedBy, ticket: view(row) });
      Object.assign(row, { status: "done", claimedBy: null, claimedAt: null, releasedIn: body.version, releasedEntry: body.entryId ?? null, releasedAt: body.releasedAt ?? iso(), movedAt: iso() });
      return ok({ ticket: view(row) });
    }
    if (part === "unship") {
      if (row.status !== "done") return no(409, "illegal", { heldBy: null, ticket: view(row) });
      Object.assign(row, { status: "open", releasedIn: null, releasedEntry: null, releasedAt: null, movedAt: iso() });
      return ok({ ticket: view(row) });
    }
    if (part === "stamp") {
      if (row.status !== "done") return no(409, "notDone", { ticket: view(row) });
      if (row.releasedIn) return no(409, "alreadyStamped", { ticket: view(row) });
      Object.assign(row, { releasedIn: body.version, releasedEntry: body.entryId ?? null, releasedAt: body.releasedAt });
      return ok({ ticket: view(row) });
    }
    if (part === "links") {
      const target = find(other ?? String(body.otherId));
      const pair = target ? [row.id, target.id].sort().join(" ") : "";
      if (method === "DELETE") return ok({ removed: links.delete(pair), related: relatedTo(row) });
      if (!target) return words(["The linked ticket must be a ticket in this project."]);
      if (target === row) return words(["A ticket cannot be linked to itself."]);
      const created = !links.has(pair);
      links.add(pair);
      return ok({ created, related: relatedTo(row) }, created ? 201 : 200);
    }
    if (part === "images") {
      if (method === "POST") {
        if (row.status === "done") return no(409, "done");
        const bytes = new Uint8Array(Buffer.from(String(body.image), "base64"));
        if (bytes[0] !== 0x89) return words(["An image must be a JPEG, PNG or WebP file."]);
        const image = { id: `image${images.length + 1}`, ticketId: row.id, contentType: "image/png", byteSize: bytes.length, addedBy: by, createdAt: iso() };
        images.push({ ...image, bytes });
        return ok({ image }, 201);
      }
      if (other === undefined) return ok({ images: images.filter((image) => image.ticketId === row.id).map(({ bytes: _bytes, ...image }) => image) });
      const image = images.find((one) => one.id === other && one.ticketId === row.id);
      return image ? { status: 200, body: image.bytes, headers: { "content-type": image.contentType } } : no(404, "missing");
    }
    return { status: 404, body: "<!doctype html>Not found" };
  }

  const fetch = async (input: string | URL | Request, init: RequestInit = {}): Promise<Response> => {
    const url = new URL(String(input));
    const headers = new Headers(init.headers);
    const method = init.method ?? "GET";
    const body = init.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {};
    const prefix = `/api/v1/projects/${project}/tickets`;
    const etag = `"${version}"`;
    let reply: Reply;
    if (headers.get("authorization") !== `Bearer ${token}`) reply = no(401, "unauthorized");
    else if (!url.pathname.startsWith(prefix)) reply = { status: 404, body: "<!doctype html>Not found" };
    else if (method === "GET" && headers.get("if-none-match") === etag) reply = { status: 304 };
    else reply = answer(method, url.pathname.slice(prefix.length), url.searchParams, headers.get("x-board-actor"), body);
    if (method === "GET" && reply.status === 200) reply.headers = { etag, ...reply.headers };
    if (method !== "GET" && reply.status < 300) version += 1;
    requests.push({ method, path: url.pathname + url.search, headers, status: reply.status, body: init.body ? body : null });
    const payload = reply.body === undefined ? null : typeof reply.body === "string" || reply.body instanceof Uint8Array ? reply.body : JSON.stringify(reply.body);
    return new Response(payload as string | Uint8Array<ArrayBuffer> | null, { status: reply.status, headers: reply.headers });
  };

  return { fetch, requests, clock, project, token };
}
