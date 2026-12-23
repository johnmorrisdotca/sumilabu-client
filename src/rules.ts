/**
 * The statuses a ticket can have. `done` is written by `ship` only.
 * @example
 * ```ts
 * import { TICKET_STATUSES } from "@johnmorrisdotca/sumilabu-client";
 *
 * console.log(TICKET_STATUSES.join(", "));
 * ```
 */
export const TICKET_STATUSES = ["open", "inProgress", "done", "dropped"] as const;
/**
 * One of `TICKET_STATUSES`.
 * @example
 * ```ts
 * import { type TicketStatus } from "@johnmorrisdotca/sumilabu-client";
 *
 * const status: TicketStatus = "open";
 * console.log(status);
 * ```
 */
export type TicketStatus = (typeof TICKET_STATUSES)[number];

/**
 * The statuses a move may name: every one but `done`.
 * @example
 * ```ts
 * import { TICKET_MOVE_TARGETS } from "@johnmorrisdotca/sumilabu-client";
 *
 * console.log(TICKET_MOVE_TARGETS.join(", "));
 * ```
 */
export const TICKET_MOVE_TARGETS = ["open", "inProgress", "dropped"] as const;
/**
 * One of `TICKET_MOVE_TARGETS`.
 * @example
 * ```ts
 * import { type TicketMoveTarget } from "@johnmorrisdotca/sumilabu-client";
 *
 * const to: TicketMoveTarget = "dropped";
 * console.log(to);
 * ```
 */
export type TicketMoveTarget = (typeof TICKET_MOVE_TARGETS)[number];

/**
 * The kinds of ticket.
 * @example
 * ```ts
 * import { TICKET_KINDS } from "@johnmorrisdotca/sumilabu-client";
 *
 * console.log(TICKET_KINDS.join(", "));
 * ```
 */
export const TICKET_KINDS = ["feature", "fix", "chore"] as const;
/**
 * One of `TICKET_KINDS`.
 * @example
 * ```ts
 * import { type TicketKind } from "@johnmorrisdotca/sumilabu-client";
 *
 * const kind: TicketKind = "fix";
 * console.log(kind);
 * ```
 */
export type TicketKind = (typeof TICKET_KINDS)[number];

/**
 * The priorities, highest first. A ticket nobody has graded has none.
 * @example
 * ```ts
 * import { TICKET_PRIORITIES } from "@johnmorrisdotca/sumilabu-client";
 *
 * console.log(TICKET_PRIORITIES[0]);
 * ```
 */
export const TICKET_PRIORITIES = ["high", "normal", "low"] as const;
/**
 * One of `TICKET_PRIORITIES`.
 * @example
 * ```ts
 * import { type TicketPriority } from "@johnmorrisdotca/sumilabu-client";
 *
 * const priority: TicketPriority = "high";
 * console.log(priority);
 * ```
 */
export type TicketPriority = (typeof TICKET_PRIORITIES)[number];

/**
 * The efforts, smallest first. A ticket nobody has graded has none.
 * @example
 * ```ts
 * import { TICKET_EFFORTS } from "@johnmorrisdotca/sumilabu-client";
 *
 * console.log(TICKET_EFFORTS[0]);
 * ```
 */
export const TICKET_EFFORTS = ["small", "medium", "large"] as const;
/**
 * One of `TICKET_EFFORTS`.
 * @example
 * ```ts
 * import { type TicketEffort } from "@johnmorrisdotca/sumilabu-client";
 *
 * const effort: TicketEffort = "small";
 * console.log(effort);
 * ```
 */
export type TicketEffort = (typeof TICKET_EFFORTS)[number];

/**
 * The board's limits, in characters; `imageBytes` is in bytes and `images` is a count for each ticket.
 * @example
 * ```ts
 * import { TICKET_LIMITS } from "@johnmorrisdotca/sumilabu-client";
 *
 * console.log(`A title is at most ${TICKET_LIMITS.title} characters.`);
 * ```
 */
export const TICKET_LIMITS = {
  titleMin: 8,
  title: 120,
  detail: 16000,
  note: 16000,
  askedBy: 60,
  claimedBy: 80,
  releasedIn: 40,
  releasedEntry: 120,
  key: 80,
  area: 80,
  images: 4,
  imageBytes: 524288,
} as const;

/**
 * How long a claim lasts: six hours, in milliseconds.
 * @example
 * ```ts
 * import { LEASE_MS } from "@johnmorrisdotca/sumilabu-client";
 *
 * console.log(LEASE_MS / 3_600_000, "hours");
 * ```
 */
export const LEASE_MS = 6 * 60 * 60 * 1000;

/**
 * A ticket as the board returns it. Dates are ISO strings.
 * @example
 * ```ts no-run
 * import { type Ticket } from "@johnmorrisdotca/sumilabu-client";
 *
 * export const label = (ticket: Ticket) => `${ticket.shortId} ${ticket.title}`;
 * ```
 */
export type Ticket = {
  id: string;
  projectKey: string;
  key: string | null;
  seq: number | null;
  /** `DEMO-12`. Every call that takes a ticket's id takes this too. */
  shortId: string | null;
  parentId: string | null;
  title: string;
  detail: string | null;
  area: string | null;
  kind: TicketKind;
  status: TicketStatus;
  priority: TicketPriority | null;
  effort: TicketEffort | null;
  askedBy: string | null;
  claimedBy: string | null;
  claimedAt: string | null;
  /** True while somebody's claim is inside its six hours. */
  heldNow: boolean;
  releasedIn: string | null;
  releasedEntry: string | null;
  releasedAt: string | null;
  editedBy: string | null;
  editedAt: string | null;
  createdAt: string;
  movedAt: string;
};

/**
 * A ticket read by itself, which also names its relatives by short id.
 * @example
 * ```ts no-run
 * import { type TicketDetail } from "@johnmorrisdotca/sumilabu-client";
 *
 * export const family = (ticket: TicketDetail) => [ticket.parent, ...ticket.children];
 * ```
 */
export type TicketDetail = Ticket & { parent: string | null; children: string[]; related: string[] };

/**
 * Whether a claim is still inside its six hours. A lapsed claim is stale, not waiting: somebody started the work.
 * @param ticket The ticket, or just who claimed it and when.
 * @param now The time to measure from, in milliseconds. Now, unless given.
 * @returns True while the claim is live.
 * @example
 * ```ts
 * import { isHeld } from "@johnmorrisdotca/sumilabu-client";
 *
 * console.log(isHeld({ claimedBy: "Ann", claimedAt: new Date().toISOString() }));
 * ```
 */
export function isHeld(ticket: Pick<Ticket, "claimedBy" | "claimedAt">, now = Date.now()): boolean {
  if (!ticket.claimedBy?.trim() || !ticket.claimedAt) return false;
  const since = Date.parse(ticket.claimedAt);
  return Number.isFinite(since) && now - since <= LEASE_MS;
}

const count = (n: number) => n.toLocaleString("en-US");

/**
 * What the board would refuse about a ticket's words, one sentence each. Only the fields given are checked.
 * @param words The fields to check. One left out is not checked.
 * @returns One sentence for each problem; empty when there is none.
 * @example
 * ```ts
 * import { ticketProblems } from "@johnmorrisdotca/sumilabu-client";
 *
 * console.log(ticketProblems({ title: "Clock" }));
 * ```
 */
export function ticketProblems(words: { title?: string; detail?: string | null; area?: string | null; askedBy?: string | null; key?: string | null }): string[] {
  const problems: string[] = [];
  if (words.title !== undefined) {
    const length = words.title.trim().length;
    if (length < TICKET_LIMITS.titleMin) problems.push(`Say what is wanted in at least ${TICKET_LIMITS.titleMin} characters.`);
    if (length > TICKET_LIMITS.title) problems.push(`A title is at most ${TICKET_LIMITS.title} characters; the rest belongs in the detail.`);
  }
  if ((words.detail ?? "").length > TICKET_LIMITS.detail) problems.push(`The detail is at most ${count(TICKET_LIMITS.detail)} characters.`);
  if ((words.area ?? "").trim().length > TICKET_LIMITS.area) problems.push(`An area is at most ${TICKET_LIMITS.area} characters.`);
  if ((words.askedBy ?? "").trim().length > TICKET_LIMITS.askedBy) problems.push(`A name is at most ${TICKET_LIMITS.askedBy} characters.`);
  if (words.key != null) {
    if (words.key.length > TICKET_LIMITS.key) problems.push(`A key is at most ${TICKET_LIMITS.key} characters.`);
    else if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(words.key)) problems.push("A key is lower-case letters and digits joined by single hyphens.");
  }
  return problems;
}

/**
 * What the board would refuse about a note, one sentence each.
 * @param note The note's text.
 * @returns One sentence for each problem; empty when there is none.
 * @example
 * ```ts
 * import { noteProblems } from "@johnmorrisdotca/sumilabu-client";
 *
 * console.log(noteProblems(" "));
 * ```
 */
export function noteProblems(note: string): string[] {
  if (!note.trim()) return ["A note needs at least one character that is not a space."];
  return note.length > TICKET_LIMITS.note ? [`A note is at most ${count(TICKET_LIMITS.note)} characters.`] : [];
}

function rank<T extends string>(order: readonly T[], value: T | null): number {
  return value === null ? order.length : order.indexOf(value);
}

/**
 * Sorts tickets by quick win: highest priority, then smallest effort, then the newest move. Ungraded tickets go last.
 * @param a One ticket.
 * @param b The other.
 * @returns Below zero when `a` comes first, as `Array.sort` wants.
 * @example
 * ```ts
 * import { byQuickWin } from "@johnmorrisdotca/sumilabu-client";
 *
 * const tickets = [
 *   { priority: null, effort: null, movedAt: "2026-01-01" },
 *   { priority: "high" as const, effort: "small" as const, movedAt: "2026-01-01" },
 * ];
 * console.log(tickets.sort(byQuickWin)[0]?.priority);
 * ```
 */
export function byQuickWin(a: Pick<Ticket, "priority" | "effort" | "movedAt">, b: Pick<Ticket, "priority" | "effort" | "movedAt">): number {
  return (
    rank(TICKET_PRIORITIES, a.priority) - rank(TICKET_PRIORITIES, b.priority) ||
    rank(TICKET_EFFORTS, a.effort) - rank(TICKET_EFFORTS, b.effort) ||
    b.movedAt.localeCompare(a.movedAt)
  );
}
