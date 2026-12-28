# Changelog

## [1.1.3] - 2026-12-28

- The demo and the docs site have the family's new header, tabs, buttons and footer, from Kazoku UI 2.1. / デモとドキュメントサイトのヘッダー、タブ、ボタン、フッターを、Kazoku UI 2.1 の新しいものにしました。

## [1.1.2] - 2026-12-23

- The name of who is writing may have accents, like José.

## [1.1.1] - 2026-12-23

- `sumilabu-task` finds a ticket by its short id when the id's letters are not the project's name.

## [1.1.0] - 2026-12-23

`sumilabu-task` now takes the place of an app's own task script without anybody learning new words.

- A ticket's key works wherever its id does.
- `--fix`, `--kind`, `ship` and `edit --append`, as some apps' scripts had them.
- `add --image <picture>` files a ticket with its pictures, and `show` saves a ticket's pictures and prints where.
- `--env <file>` reads settings from a file, and `--areas <a,b,c>` refuses an area the project does not have.
- A board named `…-dev` takes its key from `SUMILABU_BOARD_DEV_TOKEN`.

## [1.0.0] - 2026-12-23

The first release.

- `createBoard` and `boardFromEnv`: every ticket call of the SumiLabu board, with typed answers and refusals in words.
- `createTelemetry` and `telemetryFromEnv`: events that never throw, never hold a page up and are never lost for being too long.
- `sumilabu-task`: the board from a terminal.
- `/node`: the key saved on this computer, and a cache on disk.
