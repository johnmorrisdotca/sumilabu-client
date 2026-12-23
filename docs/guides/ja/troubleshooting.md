---
title: "困ったときは"
section: troubleshooting
order: 6
description: "エラーメッセージの意味と、その直し方。"
---

## “refused the board key”（ボードがキーを受け付けない）

そのプロジェクトのキーではありません。キーはプロジェクトごとに違い、`my-app-dev` と `my-app` は別のプロジェクトです。テレメトリーのキーでも、ボードは使えません。

## “could not be reached”、“did not answer within 10 seconds”（つながらない、応答がない）

応答がありませんでした。`SUMILABU_BOARD_URL` のアドレスを確かめてから、もう一度試してください。書き込みが時間切れになったときは、送り直す前にチケットを読んでください。ボード側では処理が終わっていることがあります。

## “The board's address must start with https://”（アドレスは https:// で始める必要があります）

`https://` でないと、キーを途中でほかの人に読まれるおそれがあります。`http://` を使えるのは `localhost` だけです。

## “use at most 80 plain Latin letters, digits and signs”（名前は半角の英数字と記号で 80 文字まで）

書き込む人の名前は、HTTP ヘッダーで送ります。ヘッダーには日本語やアクセント記号付きの文字を入れられないので、名前はローマ字で書いてください。タイトル、詳細、メモは何語でもかまいません。

## 自分のチケットなのに “is held by …” と出る

名前は毎回まったく同じにしてください。ボードにとって、`Ann` と `ann` は別の人です。

## テレメトリーが届かない

`send` は `false` を返すだけで、理由は言いません。まず `telemetry.enabled` を見てください。キーがなければ `false` です。次に、キーがそのプロジェクトのテレメトリー用のものか、関数が `send` の終わりを待っているかを確かめてください。
