---
title: "Troubleshooting"
section: troubleshooting
order: 6
description: "What each error message means and what to do about it."
---

## "refused the board key"

The key is not the key of that project. Each project has its own, and `my-app-dev` is a different project from `my-app`. The telemetry key does not open the board either.

## "could not be reached" or "did not answer within 10 seconds"

Nothing came back. Check the address in `SUMILABU_BOARD_URL`, then try again. After a write that timed out, read the ticket before you send it again: the board may have done it.

## "The board's address must start with https://"

The key would otherwise travel where others can read it. Plain `http://` is allowed for `localhost` only.

## "use at most 80 plain Latin letters, digits and signs"

The name of who is writing travels in a header, which cannot carry Japanese or accented letters. Write the name in Latin letters there. Titles, details and notes may be in any language.

## "is held by …" for my own ticket

The name must be exactly the same each time: `Ann` and `ann` are two people to the board.

## Telemetry does not arrive

`send` answers `false` and says no more. Look at `telemetry.enabled` first: it is `false` when there is no key. Then check that the key is the telemetry key of that project, and that the function waits for `send` to finish.
