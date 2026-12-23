#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";

import { type Board, type Outcome, type Refusal, type TicketChange, createBoard } from "./board.js";
import { diskCache, savedBoardKey } from "./node.js";
import { TICKET_EFFORTS, TICKET_LIMITS, TICKET_PRIORITIES, type Ticket, byQuickWin, isHeld, noteProblems, ticketProblems } from "./rules.js";

const USAGE = `sumilabu-task: a project's ticket board, from a terminal

  sumilabu-task --board <project> [command]

  list                                   what is waiting and who holds what (the default)
  show <id>                              a ticket with its links, notes and pictures
  add "<title>" [--detail "…"] [--area <area>] [--key <key>] [--bug | --chore] [--by "<who>"]
  claim <id> --by "<who>"                take a ticket for six hours
  release <id> --by "<who>"              put it back
  done <id> --version <v> [--entry "…"] --by "<who>"
  undone <id> --reason "…" --by "<who>"  take back a release that never went out
  drop <id> --by "<who>"                 answered no, and kept on the record
  reopen <id> --by "<who>"               bring a dropped ticket back
  grade <id> [--priority high|normal|low|none] [--effort small|medium|large|none]
  edit <id> [--title "…"] [--detail "…"] [--area "…"] --by "<who>"
  note <id> "<text>" --by "<who>"        add a note; notes are never changed
  attach <id> <picture>… --by "<who>"    add JPEG, PNG or WebP pictures
  link <id> (--parent <id|none> | --related <id> [--remove]) --by "<who>"
  history <id>                           every change to its title or detail

<id> is the short id (DEMO-12) or the whole one. When --board is given twice the last one counts, so a script can name
a project's own board and you can still ask for another.

The key comes from SUMILABU_BOARD_TOKEN for the project's own board; otherwise from the Mac keychain item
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

async function show(board: Board, id: string): Promise<void> {
  const ticket = await board.get(id);
  if (!ticket) throw new Stop(`There is no ticket ${id}.`);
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
  for (const image of images ?? []) console.log(`\n${image.createdAt}  ${image.addedBy ?? "?"}  picture ${image.id} (${image.contentType}, ${Math.ceil(image.byteSize / 1024)} KB)`);
}

async function main(argv: string[]): Promise<void> {
  const text = { type: "string" } as const;
  const flag = { type: "boolean" } as const;
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      board: { type: "string", multiple: true }, by: text, title: text, detail: text, area: text, key: text, version: text, entry: text,
      reason: text, priority: text, effort: text, parent: text, related: text, bug: flag, chore: flag, remove: flag, help: { type: "boolean", short: "h" },
    },
  });
  if (values.help) return console.log(USAGE);

  const own = process.env.SUMILABU_BOARD_PROJECT?.trim() || values.board?.[0];
  const project = values.board?.at(-1) ?? own;
  if (!project) usage("Which board? Say --board <project>.");
  const token = (project === own && process.env.SUMILABU_BOARD_TOKEN?.trim()) || savedBoardKey(project);
  if (!token) throw new Stop(`There is no key for the board ${project}. Set SUMILABU_BOARD_TOKEN, or save it in ~/.config/sumilabu-board/${project}.`);
  const board = createBoard({ project, token, url: process.env.SUMILABU_BOARD_URL, cache: diskCache() });

  const [command = "list", id = "", ...rest] = positionals;
  const say = (what: string) => console.log(`${what} on ${board.host}`);
  const needId = () => id || usage(`Which ticket? sumilabu-task ${command} <id>`);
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
      return show(board, needId());
    case "add": {
      if (!id) usage('What is wanted? sumilabu-task add "<title>"');
      if (values.bug && values.chore) usage("A ticket is a --bug or a --chore, not both.");
      const draft = { title: id.trim(), detail: values.detail ?? null, area: values.area?.trim() || null, askedBy: values.by?.trim() || null, key: values.key ?? null };
      checked(ticketProblems(draft));
      const { ticket } = done(await board.create({ ...draft, kind: values.bug ? "fix" : values.chore ? "chore" : "feature" }, draft.askedBy));
      return say(`added ${ticket.shortId ?? ticket.id} (${ticket.id})`);
    }
    case "claim": {
      const actor = who();
      done(await board.claim(needId(), actor));
      return say(`${id} in progress, held by ${actor}`);
    }
    case "release":
    case "reopen":
      done(await board.update(needId(), { status: "open" }, who()));
      return say(`${id} ${command === "release" ? "released" : "reopened"}`);
    case "drop":
      done(await board.update(needId(), { status: "dropped" }, who()));
      return say(`${id} dropped`);
    case "done": {
      const version = values.version?.trim() || usage("Which version carried it? Say --version <v>.");
      done(await board.ship(needId(), { version, entryId: values.entry?.trim() || version }, who()));
      return say(`${id} done in ${version}`);
    }
    case "undone":
      done(await board.unship(needId(), values.reason ?? usage('Say why with --reason "…".'), who()));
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
      done(await board.update(needId(), change, values.by?.trim() || null));
      return say(`${id} graded`);
    }
    case "edit": {
      const { title, detail, area } = values;
      if (title === undefined && detail === undefined && area === undefined) usage("Say what to change: --title, --detail or --area.");
      checked(ticketProblems({ title, detail, area }));
      done(await board.update(needId(), { title, detail, area }, who()));
      return say(`${id} edited`);
    }
    case "note": {
      const note = rest[0] ?? usage('What is the note? sumilabu-task note <id> "<text>"');
      checked(noteProblems(note));
      done(await board.addNote(needId(), note, who()));
      return say(`note added to ${id}`);
    }
    case "attach": {
      if (rest.length === 0) usage("Which picture? sumilabu-task attach <id> <picture>");
      const actor = who();
      for (const file of rest) {
        done(await board.addImage(needId(), picture(file), actor));
        say(`${file} added to ${id}`);
      }
      return;
    }
    case "link": {
      const { parent, related } = values;
      if ((parent === undefined) === (related === undefined)) usage("Say --parent <id|none> or --related <id>.");
      if (parent !== undefined) {
        done(await board.update(needId(), { parentId: parent === "none" ? null : parent }, who()));
        return say(parent === "none" ? `${id} has no parent now` : `${id} is under ${parent}`);
      }
      const other = related as string;
      const { changed } = done(await (values.remove ? board.unrelate(needId(), other, who()) : board.relate(needId(), other, who())));
      return say(`${id} ${values.remove ? (changed ? "is no longer related to" : "was not related to") : changed ? "is related to" : "was already related to"} ${other}`);
    }
    case "history": {
      const edits = await board.history(needId());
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
