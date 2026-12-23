---
title: "Getting started"
section: tutorial
order: 1
description: "Install the package, connect to your project's board, read what is waiting and take a ticket."
---

## Install

```sh
npm install @johnmorrisdotca/sumilabu-client
```

It needs Node 22 or later. It is ES modules with TypeScript types, and it has no dependencies.

## Set the key

Each project has a board of its own, and each board has a key. Give the key to your server as `SUMILABU_BOARD_TOKEN`. It can write to the board, so never send it to a browser: call the client from a server, a script or a server component.

| Name | What it is |
|---|---|
| `SUMILABU_BOARD_TOKEN` | The board's key. |
| `SUMILABU_BOARD_PROJECT` | Another project than the one your code names, such as `my-app-dev`. Optional. |
| `SUMILABU_BOARD_URL` | Another server. Optional. It must be `https://`, unless it is your own computer. |

## Read the board

`boardFromEnv` answers `null` when there is no key, so a page can say that the board is not connected.

```ts no-run
import { boardFromEnv, byQuickWin } from "@johnmorrisdotca/sumilabu-client";

const board = boardFromEnv("my-app");
if (!board) {
  console.log("The board is not connected.");
} else {
  const tickets = await board.list({ unfinished: true });
  for (const ticket of tickets.sort(byQuickWin)) console.log(ticket.shortId, ticket.title);
}
```

## Take a ticket

A claim lasts six hours. Every write names who made it: at most 80 plain Latin letters, digits and signs.

```ts no-run
import { boardFromEnv } from "@johnmorrisdotca/sumilabu-client";

const board = boardFromEnv("my-app");
if (!board) throw new Error("SUMILABU_BOARD_TOKEN is not set.");
const claimed = await board.claim("MY-APP-12", "Ann");
console.log(claimed.ok ? `Yours: ${claimed.ticket.title}` : claimed.problems.join(" "));
```

Next: [Tickets](tickets.md), [Telemetry](telemetry.md) and [the command](command-line.md).
