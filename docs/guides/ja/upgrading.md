---
title: "移行とアップグレード"
section: upgrading
order: 7
description: "アプリにコピーしたクライアントからの移行と、新しいバージョンで変わること。"
---

## 独自のクライアントからの移行

小さなボード用クライアントをコピーして使ってきたアプリは、次の手順で移れます。

1. パッケージを入れ、設定の部分を `boardFromEnv("my-app")` に置き換えます。環境変数の名前は同じです。
2. 呼び出しを置き換えます。

| コピーしたクライアント | このパッケージ |
|---|---|
| `boardList({ unfinished: true })` | `board.list({ unfinished: true })` |
| `boardGet(id)` | `board.get(id)` |
| `boardCreate(draft, actor)` | `board.create(draft, actor)` |
| `boardMove(id, "inProgress", actor)` | `board.claim(id, actor)` |
| `boardMove(id, to, actor)` | `board.update(id, { status: to }, actor)` |
| `boardGrade(id, grade)` | `board.update(id, grade, null)` |
| `boardShip`、`boardUnship` | `board.ship`、`board.unship` |
| `boardAddNote`、`boardNotes`、`boardHistory` | `board.addNote`、`board.notes`、`board.history` |
| `boardSetParent(id, parentId, actor)` | `board.update(id, { parentId }, actor)` |
| `boardRelate(id, otherId, actor, remove)` | `board.relate` または `board.unrelate` |

3. アプリ独自の用語があれば、`Ticket` をその用語に変換する小さなファイルを一つだけ残します。
4. タスク用のスクリプトを `sumilabu-task --board my-app` に置き換え、コピーを消します。

多くのコピーと違う点が二つあります。一覧の取得に失敗すると、空の一覧ではなく例外になります。アドレスが間違っているときも、「チケットがない」ではなく例外になります。

## バージョンの上がり方

セマンティックバージョニングに従います。コードが動かなくなるおそれのある変更は、最初の番号が上がるときだけです。断られた理由（`reason`）は、二番目の番号が上がるときに増えることがあります。`reason` で `switch` するときは、`default` も書いてください。変更はすべて[変更履歴](https://github.com/johnmorrisdotca/sumilabu-client/blob/main/CHANGELOG.md)（英語）にあります。
