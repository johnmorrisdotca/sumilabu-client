---
title: "Tickets"
section: how-to
order: 2
description: "The moves a ticket can make, what each refusal means, and how to ship, note, link and cache."
---

## The moves

| From | May go to | How |
|---|---|---|
| `open` | `inProgress` | `claim` |
| `open`, `inProgress` | `dropped` | `update` with `status: "dropped"` |
| `inProgress`, `dropped` | `open` | `update` with `status: "open"` |
| `open`, `inProgress` | `done` | `ship`, with the version that carried it |
| `done` | `open` | `unship`, only for a release that never went out |

A claim lasts six hours. After that it is stale: the ticket still says who started it, and somebody else may take it over. `ticket.heldNow` says which it is.

## When the board says no

A write that is refused changes nothing. `problems` says why in English sentences, and `reason` is one word for your code:

| `reason` | What happened |
|---|---|
| `missing` | There is no such ticket. |
| `held` | Somebody else has it; `heldBy` says who. |
| `illegal` | The ticket cannot make that move from where it is. |
| `done` | The ticket is done, and its words are frozen with its release. |
| `keyTaken` | Another ticket has that key. |
| `notDone`, `alreadyStamped` | `stamp` is only for a done ticket with no release recorded. |
| `invalid` | Something is too long, too short or not a value the board knows. |

```ts no-run
import { boardFromEnv } from "@johnmorrisdotca/sumilabu-client";

const board = boardFromEnv("my-app");
if (!board) throw new Error("SUMILABU_BOARD_TOKEN is not set.");
const outcome = await board.ship("MY-APP-12", { version: "1.4.0", entryId: "a1b2c3d" }, "Ann");
if (!outcome.ok && outcome.reason === "held") console.log(`Ask ${outcome.heldBy} first.`);
```

Check a form before sending it, with the board's own limits:

```ts
import { ticketProblems } from "@johnmorrisdotca/sumilabu-client";

console.log(ticketProblems({ title: "Clock" }));
// [ 'Say what is wanted in at least 8 characters.' ]
```

## Words, grades, notes and links

`update` changes the title, detail, area, kind, grade or parent, in one write. The board keeps every earlier title and detail: read them with `history`. A done ticket still takes notes, and notes are never changed.

```ts no-run
import { boardFromEnv } from "@johnmorrisdotca/sumilabu-client";

const board = boardFromEnv("my-app");
if (!board) throw new Error("SUMILABU_BOARD_TOKEN is not set.");
await board.update("MY-APP-12", { priority: "high", effort: "small", parentId: "MY-APP-3" }, "Ann");
await board.addNote("MY-APP-12", "Tried on a phone: the date is cut off.", "Ben");
await board.relate("MY-APP-12", "MY-APP-9", "Ann");
```

## Ask cheaply

The board marks each answer with a tag. Give the client a cache and it sends the tag back; an unchanged board then answers with no body. Do not poll: an unchanged answer is still a call.

```ts no-run
import { boardFromEnv } from "@johnmorrisdotca/sumilabu-client";
import { diskCache } from "@johnmorrisdotca/sumilabu-client/node";

const board = boardFromEnv("my-app", { cache: diskCache() });
if (!board) throw new Error("SUMILABU_BOARD_TOKEN is not set.");
console.log((await board.list({ unfinished: true })).length);
```
