---
title: "Upgrading"
section: upgrading
order: 7
description: "Moving from a client copied into your app, and what a new version may change."
---

## From a client of your own

Many apps began with a copy of a small board client. To move one over:

1. Install the package and replace the copy's settings with `boardFromEnv("my-app")`. The names in the environment stay the same.
2. Replace the calls:

| In a copied client | Here |
|---|---|
| `boardList({ unfinished: true })` | `board.list({ unfinished: true })` |
| `boardGet(id)` | `board.get(id)` |
| `boardCreate(draft, actor)` | `board.create(draft, actor)` |
| `boardMove(id, "inProgress", actor)` | `board.claim(id, actor)` |
| `boardMove(id, to, actor)` | `board.update(id, { status: to }, actor)` |
| `boardGrade(id, grade)` | `board.update(id, grade, null)` |
| `boardShip`, `boardUnship` | `board.ship`, `board.unship` |
| `boardAddNote`, `boardNotes`, `boardHistory` | `board.addNote`, `board.notes`, `board.history` |
| `boardSetParent(id, parentId, actor)` | `board.update(id, { parentId }, actor)` |
| `boardRelate(id, otherId, actor, remove)` | `board.relate` or `board.unrelate` |

3. Keep your app's own words, if it has any, in one small file that turns a `Ticket` into them.
4. Replace the app's task script with `sumilabu-task --board my-app`, and delete the copy.

Two answers differ from most copies. A list that fails throws instead of coming back empty, and a wrong address throws instead of reading as "no such ticket".

## Between versions

Versions follow semantic versioning: a change that could break your code comes only with a new first number. A new `reason` for a refusal may come with a new second number, so give a `switch` on `reason` a default. The [changelog](https://github.com/johnmorrisdotca/sumilabu-client/blob/main/CHANGELOG.md) lists every change.
