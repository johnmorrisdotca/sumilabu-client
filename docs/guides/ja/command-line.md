---
title: "コマンド"
section: how-to
order: 4
description: "sumilabu-task を使って、ターミナルからチケットを読んだり、状態を変えたりします。"
---

## 準備

`package.json` に、そのプロジェクトのボードを一度だけ書きます。

```json
{ "scripts": { "task": "sumilabu-task --board my-app" } }
```

これで `pnpm task` と打つと、未着手のチケットと、だれがどれを作業中かが表示されます。`--board` を二回書くと、あとのほうが使われます。`pnpm task --board another-app` で、別のボードを見られます。

必要なら、この行に設定を二つ足せます。`--env .env.local` は、キーとアドレスをファイルから読みます。`--areas web,api` は、指定したエリア以外を断ります。チケットの番号を書くところには、チケットキーも書けます。

## キーの場所

プロジェクト自身のボードでは、`SUMILABU_BOARD_TOKEN` があればそれを使います。ただし、ボードの名前が `-dev` で終わる場合は、代わりに `SUMILABU_BOARD_DEV_TOKEN` を使います。ない場合と、別のボードを見る場合は、パソコンの中を次の順に探します。

1. Mac では、キーチェーンの `sumilabu board <プロジェクト名>` という項目
2. ファイル `~/.config/sumilabu-board/<プロジェクト名>` の最初の行

キーが画面に出ることはありません。別のボードにキーを送ることもありません。

## コマンドの一覧

```sh
pnpm task                                   # what is waiting and who holds what
pnpm task show MY-APP-12                    # one ticket, its links and notes; its pictures are saved as files
pnpm task add "Show the date" --detail "In the corner." --by "Ann"
pnpm task claim MY-APP-12 --by "Ann"        # yours for six hours
pnpm task note MY-APP-12 "Tried on a phone." --by "Ann"
pnpm task attach MY-APP-12 clock.png --by "Ann"
pnpm task done MY-APP-12 --version 1.4.0 --by "Ann"
```

ほかに `release`、`undone`、`drop`、`reopen`、`grade`、`edit`、`link`、`history` があります。`pnpm task --help` で全部見られます。断られたときは理由を表示し、終了コード 1 で終わります。

512 KB を超える画像は、Mac では自動で小さくしてから送ります。ほかの環境では、先に小さくしてください。

## 応答の保存

最後に受け取った応答は `~/.cache/sumilabu-board` に保存され、読めるのは自分だけです。ボードが変わっていなければ、次に見るときの通信はごくわずかです。保存をやめるには、`SUMILABU_BOARD_CACHE=off` を設定します。
