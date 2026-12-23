import { expect, test } from "vitest";
import { LEASE_MS, TICKET_LIMITS, type Ticket, byQuickWin, isHeld, noteProblems, ticketProblems } from "../src/index.js";

test("a claim is held for six hours", () => {
  const now = Date.parse("2026-12-23T12:00:00Z");
  const claimed = (ms: number) => ({ claimedBy: "Ann", claimedAt: new Date(now - ms).toISOString() });
  expect(isHeld(claimed(LEASE_MS), now)).toBe(true);
  expect(isHeld(claimed(LEASE_MS + 1), now)).toBe(false);
  expect(isHeld({ claimedBy: null, claimedAt: null }, now)).toBe(false);
  expect(isHeld({ claimedBy: "Ann", claimedAt: "never" }, now)).toBe(false);
});

test("words are measured at the board's own limits", () => {
  expect(ticketProblems({ title: "a".repeat(TICKET_LIMITS.title), detail: "a".repeat(TICKET_LIMITS.detail), area: "a".repeat(80), askedBy: "a".repeat(60), key: "a-b" })).toEqual([]);
  expect(ticketProblems({ title: "a".repeat(121), detail: "a".repeat(16001), area: "a".repeat(81), askedBy: "a".repeat(61), key: "A b" })).toHaveLength(5);
  expect(ticketProblems({ title: "  short  ", key: "a".repeat(81) })).toHaveLength(2);
  expect(ticketProblems({})).toEqual([]);
  expect(noteProblems("a".repeat(16001))).toEqual(["A note is at most 16,000 characters."]);
  expect(noteProblems(" ")).toHaveLength(1);
});

test("quick wins come first and ungraded tickets last", () => {
  const row = (name: string, priority: Ticket["priority"], effort: Ticket["effort"], movedAt = "2026-01-01") => ({ name, priority, effort, movedAt });
  const rows = [row("ungraded", null, null), row("low", "low", "small"), row("big", "high", "large"), row("newer", "high", "small", "2026-02-01"), row("older", "high", "small")];
  expect(rows.sort(byQuickWin).map((one) => one.name)).toEqual(["newer", "older", "big", "low", "ungraded"]);
});
