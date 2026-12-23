---
title: "How the board decides"
section: explanation
order: 5
description: "Why a claim runs out, why a refusal is an answer and an outage is an error, and why done is final."
---

## The board decides, not the client

Several people and programs may reach for one ticket in the same second. Reading the ticket first and writing afterwards would let both believe they had it. So the client sends the move, the board makes it only if it is still allowed, and the answer says who won.

## A claim runs out

Work gets abandoned: a laptop closes, a session ends. A claim that lasted for ever would hide the ticket from everybody else, so it lasts six hours. After that the ticket is stale, not waiting: `heldNow` is false, but `claimedBy` still names who started, so you can ask them. `claim` takes over a stale ticket by putting it back and taking it again.

## A refusal is an answer; an outage is an error

"Ben has it" is an ordinary answer that your code should handle, so it comes back as a value, with the reason. "The board did not answer" says nothing about the ticket, so it is thrown. That difference matters most for a list: an outage that looked like an empty list would tell everybody that there was nothing to do.

## Done is final

A done ticket records what a release carried. Changing its words afterwards would change that record, so the board refuses. What you learn later goes in a note, or in a new ticket that names the old one. `unship` is only for a release that never went out.

## Telemetry is the other way round

An app must work the same when nobody is listening. So `send` never throws, never waits long, and only says `true` or `false`.
