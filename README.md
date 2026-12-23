# SumiLabu Client スミラブ・クライアント

A typed client for the [SumiLabu](https://sumilabu.com) ticket board, a telemetry sender that never breaks the app it sits in, and `sumilabu-task`, the same board from a terminal. No dependencies.

[SumiLabu](https://sumilabu.com) のチケットボードを型付きで扱うクライアントです。アプリの動作を妨げないテレメトリー送信と、ターミナルからボードを使うコマンド `sumilabu-task` も入っています。依存パッケージはありません。

[Try it on a practice board / 練習用ボードで試す](https://johnmorrisdotca.github.io/sumilabu-client/) &nbsp; [Documentation / ドキュメント](https://johnmorrisdotca.github.io/sumilabu-client/docs/) &nbsp; [Changelog / 変更履歴](CHANGELOG.md)

SumiLabu is a private service: you need a key for your project's board. The client works only with that service's address and rules.

SumiLabu は非公開のサービスです。使うには、プロジェクトのボードのキーが必要です。このクライアントは、SumiLabu の API 専用です。

## Install / インストール

```sh
npm install @johnmorrisdotca/sumilabu-client
```

Node 22 or later, ES modules, TypeScript types included.

Node 22 以降で動きます。ES モジュールで、TypeScript の型も付いています。

## The board / ボード

```ts
import { boardFromEnv } from "@johnmorrisdotca/sumilabu-client";

const board = boardFromEnv("my-app");
if (!board) throw new Error("SUMILABU_BOARD_TOKEN is not set.");

const filed = await board.create({ title: "Show the date on the clock", kind: "feature" }, "Ann");
if (!filed.ok) throw new Error(filed.problems.join(" "));

const claimed = await board.claim(filed.ticket.id, "Ann");
if (!claimed.ok) console.log(claimed.reason, claimed.problems); // "held", ["MY-APP-12 is held by Ben."]
```

A read answers `null` when the ticket is not there. A write answers `{ ok: true, … }`, or `{ ok: false, reason, problems }` when the board says no. A wrong key, a server fault or silence throws a `BoardError`, so an outage never looks like an empty board.

読み取りは、チケットがなければ `null` を返します。書き込みは、成功すると `{ ok: true, … }`、ボードが断ると `{ ok: false, reason, problems }` を返します。キーの間違い、サーバーの障害、応答なしのときは `BoardError` を投げるので、障害を「チケットが 0 件」と取り違えることはありません。

**Keep the key on a server.** It can write to the board, so it must never reach a browser.

**キーはサーバーに置いてください。** キーがあればボードに書き込めるので、ブラウザーには決して渡さないでください。

## Telemetry / テレメトリー

```ts
import { telemetryFromEnv } from "@johnmorrisdotca/sumilabu-client";

const telemetry = telemetryFromEnv({ project: "my-app", sourceId: "my-app-web" });

await telemetry.send({ event: "import_finished", status: "ok", durationMs: 1840 });
```

`send` never throws, gives up after 0.8 seconds, and does nothing when there is no key.

`send` は例外を投げません。0.8 秒で待つのをやめ、キーがなければ何も送りません。

## The command / コマンド

```sh
npx sumilabu-task --board my-app
npx sumilabu-task --board my-app claim MY-APP-12 --by "Ann"
npx sumilabu-task --help
```

In a project, give the board once: `"task": "sumilabu-task --board my-app"` in `package.json`, then `pnpm task`.

プロジェクトでは、`package.json` に `"task": "sumilabu-task --board my-app"` と一度書いておけば、あとは `pnpm task` だけで使えます。

## Guides / ガイド

| English | 日本語 |
|---|---|
| [Getting started](docs/guides/getting-started.md) | [はじめに](docs/guides/ja/getting-started.md) |
| [Tickets](docs/guides/tickets.md) | [チケット](docs/guides/ja/tickets.md) |
| [Telemetry](docs/guides/telemetry.md) | [テレメトリー](docs/guides/ja/telemetry.md) |
| [The command](docs/guides/command-line.md) | [コマンド](docs/guides/ja/command-line.md) |

## Licence / ライセンス

[MIT](LICENSE) © John Morris
