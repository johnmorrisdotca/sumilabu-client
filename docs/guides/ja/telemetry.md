---
title: "テレメトリー"
section: how-to
order: 3
description: "アプリを遅くしたり止めたりせずに、起きたことを送ります。"
---

## イベントを送る

```ts no-run
import { telemetryFromEnv } from "@johnmorrisdotca/sumilabu-client";

const telemetry = telemetryFromEnv({
  project: "my-app",
  sourceId: "my-app-web",
  displayName: "My App",
});
await telemetry.send({ event: "import_finished", status: "ok", durationMs: 1840, metrics: { rows: 312 } });
```

`send` は、サービスがイベントを受け取ると `true`、受け取らなければ `false` を返します。例外は投げません。待つのは長くても 0.8 秒です（`timeoutMs` で変えられます）。長すぎる文字列は、イベントごと失わないように、短く切って送ります。

テレメトリーのキーは、ボードのキーとは別のものです。キーがなければ `enabled` は `false` になり、何も送りません。開発用のパソコンでは、そのままで問題ありません。

## サーバーレスで使う

サーバーレスの関数は、応答を返すとすぐに止まることがあり、そうなると、送信中のイベントも失われます。`send` が終わるのを待つか、残りの処理をホストに任せてください。Next.js では `after` を使います。

```ts no-check
import { after } from "next/server";
import { telemetryFromEnv } from "@johnmorrisdotca/sumilabu-client";

const telemetry = telemetryFromEnv({ project: "my-app", sourceId: "my-app-web" });

export async function POST() {
  after(() => telemetry.send({ event: "form_sent", status: "ok" }));
  return Response.json({ ok: true });
}
```

## 環境変数から設定する

`telemetryFromEnv` は次の環境変数を読みます。残りはコードで指定します。

| 名前 | 内容 |
|---|---|
| `SUMILABU_INGEST_TOKEN` | テレメトリーのキー。 |
| `SUMILABU_TELEMETRY_URL` | 送り先を標準から変える場合の、URL 全体。 |
| `SUMILABU_PROJECT_KEY` | プロジェクト。 |
| `SUMILABU_SOURCE_ID`、`SUMILABU_SOURCE_TYPE` | 送る側の名前と種類（`app`、`server`、`job`、`deploy`、`device`、`service`）。 |
| `SUMILABU_DISPLAY_NAME`、`SUMILABU_SERVICE` | 画面に表示する名前と、アプリのどの部分か。 |

## 送りすぎない

イベントは一つずつ保存されます。あとで見るものだけを送ってください。たとえば、終わったジョブ、失敗、15 分ごとのハートビートです。リクエストのたびに送るのは避けてください。
