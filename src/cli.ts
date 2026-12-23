#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";

import { type Board, type Outcome, type Refusal, type TicketChange, createBoard } from "./board.js";
import { diskCache, savedBoardKey } from "./node.js";
import { TICKET_EFFORTS, TICKET_KINDS, TICKET_LIMITS, TICKET_PRIORITIES, type Ticket, type TicketKind, byQuickWin, isHeld, noteProblems, ticketProblems } from "./rules.js";

const USAGE = `sumilabu-task: a project's ticket board, from a terminal

  sumilabu-task --board <project> [command]

  list                                   what is waiting and who holds what (the default)
  show <id>                              a ticket with its links, notes and pictures
  add "<title>" [--detail "…"] [--area <area>] [--key <key>] [--bug | --fix | --chore | --kind feature|fix|chore]
      [--image <picture>]… [--by "<who>"]
  claim <id> --by "<who>"                take a ticket for six hours
  release <id> --by "<who>"              put it back
  done <id> --version <v> [--entry "…"] --by "<who>"      (ship is the same)
  undone <id> --reason "…" --by "<who>"  take back a release that never went out
  drop <id> --by "<who>"                 answered no, and kept on the record
  reopen <id> --by "<who>"               bring a dropped ticket back
  grade <id> [--priority high|normal|low|none] [--effort small|medium|large|none]
  edit <id> [--title "…"] [--detail "…"] [--area "…"] [--append "<note>"] --by "<who>"
  note <id> "<text>" --by "<who>"        add a note; notes are never changed
  attach <id> <picture>… --by "<who>"    add JPEG, PNG or WebP pictures
  link <id> (--parent <id|none> | --related <id> [--remove]) --by "<who>"
  history <id>                           every change to its title or detail

<id> is the short id (DEMO-12), the whole one or the ticket's key. When --board is given twice the last one counts, so a
script can name a project's own board and you can still ask for another.

For the script in package.json:
  --env <file>       settings to read first, when the file is there; what is already set stays
  --areas <a,b,c>    the project's areas; on its own board any other is refused

The key comes from SUMILABU_BOARD_TOKEN for the project's own board (SUMILABU_BOARD_DEV_TOKEN for one named …-dev); otherwise from the Mac keychain item
"sumilabu board <project>" or the file ~/.config/sumilabu-board/<project>.
SUMILABU_BOARD_URL names another server.`;

class Stop extends Error {}

function usage(why: string): never {
  throw new Stop(`${why}\nRun sumilabu-task --help for the commands.`);
}

function done<T>(outcome: Outcome<T>): { ok: true } & T {
  if (!outcome.ok) throw new Stop((outcome as Refusal).problems.join("\n"));
  return outcome;
}

const checked = (problems: string[]) => {
  if (problems.length > 0) throw new Stop(problems.join("\n"));
};

const indent = (text: string, by: string) => text.replaceAll("\n", `\n${by}`);

function line(ticket: Ticket): string {
  const hold = !ticket.claimedBy ? ticket.status === "open" ? "waiting" : ticket.status : isHeld(ticket) ? `held by ${ticket.claimedBy}` : `stale hold: ${ticket.claimedBy}`;
  const grade = [ticket.priority && `P:${ticket.priority}`, ticket.effort && `E:${ticket.effort}`].filter(Boolean).join(" ");
  const kind = { feature: "", fix: "FIX", chore: "CHORE" }[ticket.kind] ?? "";
  return `${(ticket.shortId ?? ticket.id).padEnd(14)} ${kind.padEnd(5)} ${hold.padEnd(26)} ${grade.padEnd(18)} ${ticket.title}`;
}

function picture(file: string): Uint8Array {
  const bytes = readFileSync(file);
  if (bytes.length <= TICKET_LIMITS.imageBytes) return bytes;
  const tooBig = `${file} is over 512 KB, which is the most the board takes.`;
  if (process.platform !== "darwin") throw new Stop(tooBig);
  const folder = mkdtempSync(join(tmpdir(), "sumilabu-task-"));
  try {
    for (const [size, quality] of [[1600, 70], [1400, 60], [1200, 55], [1000, 50]]) {
      const small = join(folder, "small.jpg");
      execFileSync("sips", ["-s", "format", "jpeg", "-s", "formatOptions", String(quality), "-Z", String(size), file, "--out", small], { stdio: "ignore" });
      const shrunk = readFileSync(small);
      if (shrunk.length <= TICKET_LIMITS.imageBytes) return shrunk;
    }
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
  throw new Stop(tooBig);
}

function printTree(tickets: Ticket[]): void {
  const listed = new Set(tickets.map((ticket) => ticket.id));
  const print = (ticket: Ticket, pad: string) => {
    console.log(pad + line(ticket));
    if (ticket.detail) console.log(`${pad}    ${indent(ticket.detail, `${pad}    `)}`);
    for (const child of tickets) if (child.parentId === ticket.id) print(child, `${pad}    `);
  };
  for (const ticket of tickets) if (!ticket.parentId || !listed.has(ticket.parentId)) print(ticket, "");
}

async function show(board: Board, id: string, name: string): Promise<void> {
  const ticket = await board.get(id);
  if (!ticket) throw new Stop(`There is no ticket ${name}.`);
  const [notes, images] = await Promise.all([board.notes(id), board.images(id)]);
  console.log(line(ticket));
  console.log(`    id:       ${ticket.id}`);
  if (ticket.key) console.log(`    key:      ${ticket.key}`);
  if (ticket.area) console.log(`    area:     ${ticket.area}`);
  if (ticket.askedBy) console.log(`    asked by: ${ticket.askedBy}`);
  if (ticket.releasedIn) console.log(`    released: ${ticket.releasedIn}${ticket.releasedAt ? `, ${ticket.releasedAt}` : ""}`);
  if (ticket.parent) console.log(`    parent:   ${ticket.parent}`);
  if (ticket.children.length > 0) console.log(`    children: ${ticket.children.join(", ")}`);
  if (ticket.related.length > 0) console.log(`    related:  ${ticket.related.join(", ")}`);
  if (ticket.detail) console.log(`\n    ${indent(ticket.detail, "    ")}`);
  for (const note of notes ?? []) console.log(`\n${note.createdAt}  ${note.by ?? "?"}\n    ${indent(note.body, "    ")}`);
  if (!images?.length) return;
  const folder = mkdtempSync(join(tmpdir(), "sumilabu-task-"));
  for (const [at, image] of images.entries()) {
    const served = await board.image(id, image.id);
    if (!served) continue;
    const file = join(folder, `${at + 1}.${{ "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" }[served.contentType] ?? "bin"}`);
    writeFileSync(file, served.bytes, { mode: 0o600 });
    console.log(`\n${image.createdAt}  ${image.addedBy ?? "?"}  picture ${file} (${served.contentType}, ${Math.ceil(image.byteSize / 1024)} KB)`);
  }
}

async function main(argv: string[]): Promise<void> {
  const text = { type: "string" } as const;
  const flag = { type: "boolean" } as const;
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      board: { type: "string", multiple: true }, by: text, title: text, detail: text, area: text, key: text, version: text, entry: text,
      reason: text, priority: text, effort: text, parent: text, related: text, append: text, kind: text, env: text, areas: text,
      image: { type: "string", multiple: true }, bug: flag, fix: flag, chore: flag, remove: flag, help: { type: "boolean", short: "h" },
    },
  });
  if (values.help) return console.log(USAGE);

  if (values.env && existsSync(values.env)) process.loadEnvFile(values.env);
  const own = process.env.SUMILABU_BOARD_PROJECT?.trim() || values.board?.[0];
  const project = values.board?.at(-1) ?? own;
  if (!project) usage("Which board? Say --board <project>.");
  const setting = project.endsWith("-dev") ? "SUMILABU_BOARD_DEV_TOKEN" : "SUMILABU_BOARD_TOKEN";
  const token = (project === own && process.env[setting]?.trim()) || savedBoardKey(project);
  if (!token) throw new Stop(`There is no key for the board ${project}. Set ${setting}, or save it in ~/.config/sumilabu-board/${project}.`);
  const board = createBoard({ project, token, url: process.env.SUMILABU_BOARD_URL, cache: diskCache() });

  const [command = "list", id = "", ...rest] = positionals;
  const say = (what: string) => console.log(`${what} on ${board.host}`);
  const whole = async (name: string) => {
    if (/^c[a-z0-9]{20,}$/.test(name) || /^[A-Z][A-Z0-9-]*-\d+$/.test(name)) return name;
    const numbered = /-\d+$/.test(name) ? await board.get(name) : null;
    if (numbered) return numbered.id;
    return /^[a-z0-9]+(-[a-z0-9]+)*$/.test(name) ? ((await board.getByKey(name))?.id ?? name) : name;
  };
  const needId = () => (id ? whole(id) : usage(`Which ticket? sumilabu-task ${command} <id>`));
  const areas = project === own ? values.areas?.split(",").map((area) => area.trim()) : undefined;
  const checkArea = (area?: string) => {
    if (area?.trim() && areas && !areas.includes(area.trim())) usage(`The areas are ${areas.join(", ")}.`);
  };
  const who = () => values.by?.trim() || (command === "claim" && rest[0]?.trim()) || usage('Say who you are with --by "<who>".');

  switch (command) {
    case "list": {
      const tickets = await board.list({ unfinished: true });
      const held = tickets.filter((ticket) => isHeld(ticket));
      const waiting = tickets.filter((ticket) => !isHeld(ticket)).sort((a, b) => Number(Boolean(a.claimedBy)) - Number(Boolean(b.claimedBy)) || byQuickWin(a, b));
      console.log(`${waiting.length} waiting, ${held.length} in progress on ${board.host} (${project})\n`);
      return printTree([...held, ...waiting]);
    }
    case "show":
    case "notes":
      return show(board, await needId(), id);
    case "add": {
      if (!id) usage('What is wanted? sumilabu-task add "<title>"');
      const kinds = [values.kind, (values.bug || values.fix) && "fix", values.chore && "chore"].filter(Boolean) as string[];
      if (new Set(kinds).size > 1) usage("A ticket has one kind.");
      const [kind = "feature"] = kinds;
      if (!(TICKET_KINDS as readonly string[]).includes(kind)) usage(`--kind is one of ${TICKET_KINDS.join(", ")}.`);
      checkArea(values.area);
      const draft = { title: id.trim(), detail: values.detail ?? null, area: values.area?.trim() || null, askedBy: values.by?.trim() || null, key: values.key ?? null };
      checked(ticketProblems(draft));
      const pictures = (values.image ?? []).map((file) => ({ file, bytes: picture(file) }));
      const actor = pictures.length > 0 ? who() : draft.askedBy;
      if (pictures.length > TICKET_LIMITS.images) usage(`A ticket takes ${TICKET_LIMITS.images} pictures at most.`);
      const { ticket } = done(await board.create({ ...draft, kind: kind as TicketKind }, actor));
      say(`added ${ticket.shortId ?? ticket.id} (${ticket.id})`);
      for (const { file, bytes } of pictures) {
        done(await board.addImage(ticket.id, bytes, actor as string));
        say(`${file} added to ${ticket.shortId ?? ticket.id}`);
      }
      return;
    }
    case "claim": {
      const actor = who();
      done(await board.claim(await needId(), actor));
      return say(`${id} in progress, held by ${actor}`);
    }
    case "release":
    case "reopen":
      done(await board.update(await needId(), { status: "open" }, who()));
      return say(`${id} ${command === "release" ? "released" : "reopened"}`);
    case "drop":
      done(await board.update(await needId(), { status: "dropped" }, who()));
      return say(`${id} dropped`);
    case "ship":
    case "done": {
      const version = values.version?.trim() || usage("Which version carried it? Say --version <v>.");
      done(await board.ship(await needId(), { version, entryId: values.entry?.trim() || version }, who()));
      return say(`${id} done in ${version}`);
    }
    case "undone":
      done(await board.unship(await needId(), values.reason ?? usage('Say why with --reason "…".'), who()));
      return say(`${id} is no longer done`);
    case "grade": {
      const change: TicketChange = {};
      for (const [name, allowed] of [["priority", TICKET_PRIORITIES], ["effort", TICKET_EFFORTS]] as const) {
        const value = values[name];
        if (value === undefined) continue;
        if (value !== "none" && !(allowed as readonly string[]).includes(value)) usage(`--${name} is one of ${allowed.join(", ")} or none.`);
        Object.assign(change, { [name]: value === "none" ? null : value });
      }
      if (Object.keys(change).length === 0) usage("Say --priority or --effort.");
      done(await board.update(await needId(), change, values.by?.trim() || null));
      return say(`${id} graded`);
    }
    case "edit": {
      const { title, detail, area, append } = values;
      const words = title !== undefined || detail !== undefined || area !== undefined;
      if (!words && append === undefined) usage("Say what to change: --title, --detail, --area or --append.");
      checked([...ticketProblems({ title, detail, area }), ...(append === undefined ? [] : noteProblems(append))]);
      checkArea(area);
      const actor = who();
      const ticket = await needId();
      if (words) {
        done(await board.update(ticket, { title, detail, area }, actor));
        say(`${id} edited`);
      }
      if (append !== undefined) {
        done(await board.addNote(ticket, append, actor));
        say(`note added to ${id}`);
      }
      return;
    }
    case "note": {
      const note = rest[0] ?? usage('What is the note? sumilabu-task note <id> "<text>"');
      checked(noteProblems(note));
      done(await board.addNote(await needId(), note, who()));
      return say(`note added to ${id}`);
    }
    case "attach": {
      if (rest.length === 0) usage("Which picture? sumilabu-task attach <id> <picture>");
      const actor = who();
      const pictures = rest.map((file) => ({ file, bytes: picture(file) }));
      const ticket = await needId();
      for (const { file, bytes } of pictures) {
        done(await board.addImage(ticket, bytes, actor));
        say(`${file} added to ${id}`);
      }
      return;
    }
    case "link": {
      const { parent, related } = values;
      if ((parent === undefined) === (related === undefined)) usage("Say --parent <id|none> or --related <id>.");
      if (parent !== undefined) {
        done(await board.update(await needId(), { parentId: parent === "none" ? null : await whole(parent) }, who()));
        return say(parent === "none" ? `${id} has no parent now` : `${id} is under ${parent}`);
      }
      const name = related as string;
      const other = await whole(name);
      const { changed } = done(await (values.remove ? board.unrelate(await needId(), other, who()) : board.relate(await needId(), other, who())));
      return say(`${id} ${values.remove ? (changed ? "is no longer related to" : "was not related to") : changed ? "is related to" : "was already related to"} ${name}`);
    }
    case "history": {
      const edits = await board.history(await needId());
      if (!edits) throw new Stop(`There is no ticket ${id}.`);
      if (edits.length === 0) console.log(`${id} has not been edited.`);
      for (const edit of edits) {
        console.log(`${edit.editedAt}  ${edit.editedBy ?? "?"}  ${edit.field}`);
        console.log(`    was: ${indent(edit.oldValue ?? "(empty)", "         ")}`);
        console.log(`    now: ${indent(edit.newValue ?? "(empty)", "         ")}`);
      }
      return;
    }
    default:
      usage(`There is no command "${command}".`);
  }
}

main(process.argv.slice(2)).catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
