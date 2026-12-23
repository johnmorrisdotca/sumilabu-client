---
title: "チケット"
section: how-to
order: 2
description: "チケットの状態の変わり方、断られたときの理由、リリースの記録、メモ、関連付け、キャッシュについて。"
---

## 状態の変わり方

| 今の状態 | 変えられる状態 | 方法 |
|---|---|---|
| `open`（未着手） | `inProgress`（作業中） | `claim` |
| `open`、`inProgress` | `dropped`（見送り） | `update` に `status: "dropped"` |
| `inProgress`、`dropped` | `open` | `update` に `status: "open"` |
| `open`、`inProgress` | `done`（完了） | `ship`。リリースしたバージョンを付けます |
| `done` | `open` | `unship`。実際には出なかったリリースだけに使います |

引き受けたチケットは、6 時間のあいだ自分のものです。6 時間を過ぎると期限切れになります。始めた人の名前は残りますが、ほかの人が引き継げます。どちらの状態かは `ticket.heldNow` でわかります。

## ボードに断られたとき

断られた書き込みは、何も変えません。`problems` には理由が英語の文で、`reason` にはコードで使う一語が入ります。

| `reason` | 理由 |
|---|---|
| `missing` | そのチケットはありません。 |
| `held` | ほかの人が作業中です。だれなのかは `heldBy` でわかります。 |
| `illegal` | 今の状態からは、指定した状態に変えられません。 |
| `done` | 完了したチケットなので、内容はもう変えられません。 |
| `keyTaken` | そのチケットキー（`key`）は、ほかのチケットが使っています。 |
| `notDone`、`alreadyStamped` | `stamp` は、完了していて、リリースの記録がないチケットだけに使えます。 |
| `invalid` | 長すぎる、短すぎる、またはボードが知らない値です。 |

```ts no-run
import { boardFromEnv } from "@johnmorrisdotca/sumilabu-client";

const board = boardFromEnv("my-app");
if (!board) throw new Error("SUMILABU_BOARD_TOKEN is not set.");
const outcome = await board.ship("MY-APP-12", { version: "1.4.0", entryId: "a1b2c3d" }, "Ann");
if (!outcome.ok && outcome.reason === "held") console.log(`Ask ${outcome.heldBy} first.`);
```

送る前に、ボードと同じ決まりで入力を確かめられます。

```ts
import { ticketProblems } from "@johnmorrisdotca/sumilabu-client";

console.log(ticketProblems({ title: "Clock" }));
// [ 'Say what is wanted in at least 8 characters.' ]
```

## 内容、優先度、メモ、関連付け

`update` は、タイトル、詳細、分野、種類、優先度、手間、親チケットを一度に変えられます。前のタイトルと詳細はすべて残っていて、`history` で読めます。完了したチケットにもメモは付けられます。付けたメモは、あとから変えられません。

```ts no-run
import { boardFromEnv } from "@johnmorrisdotca/sumilabu-client";

const board = boardFromEnv("my-app");
if (!board) throw new Error("SUMILABU_BOARD_TOKEN is not set.");
await board.update("MY-APP-12", { priority: "high", effort: "small", parentId: "MY-APP-3" }, "Ann");
await board.addNote("MY-APP-12", "Tried on a phone: the date is cut off.", "Ben");
await board.relate("MY-APP-12", "MY-APP-9", "Ann");
```

## 通信を減らす

ボードは、応答に目印（ETag）を付けて返します。キャッシュを渡すと、クライアントは次にその目印を送ります。ボードが変わっていなければ、本文のない短い応答が返ります。それでも通信は一回かかるので、定期的な問い合わせ（ポーリング）はしないでください。

```ts no-run
import { boardFromEnv } from "@johnmorrisdotca/sumilabu-client";
import { diskCache } from "@johnmorrisdotca/sumilabu-client/node";

const board = boardFromEnv("my-app", { cache: diskCache() });
if (!board) throw new Error("SUMILABU_BOARD_TOKEN is not set.");
console.log((await board.list({ unfinished: true })).length);
```
