---
title: "はじめに"
section: tutorial
order: 1
description: "パッケージを入れ、プロジェクトのボードにつなぎ、未着手のチケットを読んで、一つ引き受けます。"
---

## インストール

```sh
npm install @johnmorrisdotca/sumilabu-client
```

Node 22 以降が必要です。ES モジュールで、TypeScript の型が付いています。依存パッケージはありません。

## キーを設定する

ボードはプロジェクトごとにあり、それぞれにキーがあります。キーは `SUMILABU_BOARD_TOKEN` としてサーバーに設定します。キーがあればボードに書き込めるので、ブラウザーには決して渡さないでください。クライアントは、サーバー、スクリプト、サーバーコンポーネントから呼び出します。

| 名前 | 内容 |
|---|---|
| `SUMILABU_BOARD_TOKEN` | ボードのキー。 |
| `SUMILABU_BOARD_PROJECT` | コードに書いたものとは別のプロジェクト（`my-app-dev` など）。省略できます。 |
| `SUMILABU_BOARD_URL` | 別のサーバー。省略できます。自分のパソコン以外は `https://` に限ります。 |

## ボードを読む

`boardFromEnv` は、キーがなければ `null` を返します。そのため、ページに「ボードにつながっていません」と表示できます。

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

## チケットを引き受ける

引き受けたチケットは、6 時間のあいだ自分のものになります。書き込みには必ず名前を付けます。名前に使えるのは、半角の英数字と記号で 80 文字までです。

```ts no-run
import { boardFromEnv } from "@johnmorrisdotca/sumilabu-client";

const board = boardFromEnv("my-app");
if (!board) throw new Error("SUMILABU_BOARD_TOKEN is not set.");
const claimed = await board.claim("MY-APP-12", "Ann");
console.log(claimed.ok ? `Yours: ${claimed.ticket.title}` : claimed.problems.join(" "));
```

次は、[チケット](tickets.md)、[テレメトリー](telemetry.md)、[コマンド](command-line.md)をご覧ください。
