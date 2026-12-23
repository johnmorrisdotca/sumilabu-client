---
title: "The command"
section: how-to
order: 4
description: "Read and move tickets from a terminal with sumilabu-task."
---

## Set it up

Name the project's own board once, in `package.json`:

```json
{ "scripts": { "task": "sumilabu-task --board my-app" } }
```

Then `pnpm task` prints what is waiting and who holds what. When `--board` is given twice the last one counts, so `pnpm task --board another-app` asks for another board.

## Where the key comes from

For the project's own board the command uses `SUMILABU_BOARD_TOKEN` when it is set. Otherwise, and always for another board, it looks on your computer:

1. on a Mac, the keychain item named `sumilabu board <project>`;
2. the first line of the file `~/.config/sumilabu-board/<project>`.

The key is never printed, and it is never sent for a board it does not belong to.

## The commands

```sh
pnpm task                                   # what is waiting and who holds what
pnpm task show MY-APP-12                    # one ticket, its links, notes and pictures
pnpm task add "Show the date" --detail "In the corner." --by "Ann"
pnpm task claim MY-APP-12 --by "Ann"        # yours for six hours
pnpm task note MY-APP-12 "Tried on a phone." --by "Ann"
pnpm task attach MY-APP-12 clock.png --by "Ann"
pnpm task done MY-APP-12 --version 1.4.0 --by "Ann"
```

`pnpm task --help` lists them all: `release`, `undone`, `drop`, `reopen`, `grade`, `edit`, `link` and `history` too. A command that is refused says why and ends with exit code 1.

A picture over 512 KB is made smaller first on a Mac. On another system, make it smaller yourself.

## Answers are kept

The last answers are kept in `~/.cache/sumilabu-board`, readable by you only, so that an unchanged board costs almost nothing to ask again. `SUMILABU_BOARD_CACHE=off` turns that off.
