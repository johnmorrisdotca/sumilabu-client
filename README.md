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

## The family / ファミリー

<!-- family:start (made by kazoku-family-readme from @johnmorrisdotca/kazoku-ui/family-template; change that, not this) -->
SumiLabu Client is one of a family of small packages, all made for the same site. [See them all](https://johnmorrisdotca.github.io/).
Each is at [github.com/johnmorrisdotca](https://github.com/johnmorrisdotca) or [github.com/spxis](https://github.com/spxis). Each is MIT unless it says otherwise.

SumiLabu Client は、同じサイトのために作られた小さなパッケージのファミリーの一つです。すべてのパッケージは[一覧ページ](https://johnmorrisdotca.github.io/)で見られます。どのパッケージも上の2つのアカウントのどちらかにあります。特に書かれていなければ、ライセンスは MIT です。

**Developer tools / 開発ツール**

- [Nanori](https://github.com/johnmorrisdotca/nanori) (名乗り), [demo](https://johnmorrisdotca.github.io/nanori/): Japanese names for test data.
  テストデータ用の日本人の名前。
- [REST in Pieces](https://github.com/spxis/rest-in-pieces) (レスト・イン・ピーシーズ), [demo](https://spxis.github.io/rest-in-pieces/): seeded test data and REST APIs.
  シード値で再現できるテストデータと REST API。
- [SumiLabu Client](https://github.com/johnmorrisdotca/sumilabu-client) (スミラブ・クライアント), [demo](https://johnmorrisdotca.github.io/sumilabu-client/): a ticket and telemetry client.
  チケットとテレメトリーのクライアント。
- [Tane](https://github.com/johnmorrisdotca/tane) (種), [demo](https://johnmorrisdotca.github.io/tane/): seeded random numbers.
  シード値で再現できる乱数。

**Text tools / テキストツール**

- [Hikidashi](https://github.com/johnmorrisdotca/hikidashi) (引き出し), [demo](https://johnmorrisdotca.github.io/hikidashi/): tools for Japanese text.
  日本語の文章に使える小さなツール。
- [Kirimoji](https://github.com/johnmorrisdotca/kirimoji) (切り文字), [demo](https://johnmorrisdotca.github.io/kirimoji/): a Japanese word splitter, with readings.
  日本語の文章の分かち書きと読み。
- [Ludishtein](https://github.com/johnmorrisdotca/ludishtein) (ルーディシュタイン), [demo](https://johnmorrisdotca.github.io/ludishtein/): the closest word in a list.
  いちばん近い単語の検索。

**Countries & places / 国と地域**

- [Address Plus](https://github.com/johnmorrisdotca/address-plus) (アドレスプラス), [demo](https://johnmorrisdotca.github.io/address-plus/): address parsing and formatting.
  住所の解析と整形。
- [Chikyu Earth](https://github.com/johnmorrisdotca/chikyu-earth) (地球), [demo](https://johnmorrisdotca.github.io/chikyu-earth/): a line-drawn globe.
  線画の地球儀。
- [Chizu](https://github.com/johnmorrisdotca/chizu) (地図), [demo](https://johnmorrisdotca.github.io/chizu/): maps of the world and its regions.
  世界と各地域の地図。
- [Hata](https://github.com/johnmorrisdotca/hata) (旗), [demo](https://johnmorrisdotca.github.io/hata/): flags as SVG.
  SVG の旗。
- [Kinshu](https://github.com/johnmorrisdotca/kinshu) (金種), [demo](https://johnmorrisdotca.github.io/kinshu/): currencies, cash and exchange rates.
  通貨、現金、為替レート。
- [Kuni](https://github.com/johnmorrisdotca/kuni) (国), [demo](https://johnmorrisdotca.github.io/kuni/): countries and their regions.
  世界の国と行政区画。

**Language / ことばと文字**

- [Bushu](https://github.com/johnmorrisdotca/bushu) (部首), [demo](https://johnmorrisdotca.github.io/bushu/): find a kanji by its parts.
  漢字を部品から探す。
- [Hikidashi](https://github.com/johnmorrisdotca/hikidashi) (引き出し), [demo](https://johnmorrisdotca.github.io/hikidashi/): tools for Japanese text.
  日本語の文章に使える小さなツール。
- [Jisho](https://github.com/johnmorrisdotca/jisho) (辞書), [demo](https://johnmorrisdotca.github.io/jisho/): Japanese words and kanji.
  日本語の単語と漢字。
- [Kirimoji](https://github.com/johnmorrisdotca/kirimoji) (切り文字), [demo](https://johnmorrisdotca.github.io/kirimoji/): a Japanese word splitter, with readings.
  日本語の文章の分かち書きと読み。
- [Kotoba](https://github.com/johnmorrisdotca/kotoba) (言葉), [demo](https://johnmorrisdotca.github.io/kotoba/): word lists and word-game rules.
  単語リストとことば遊びのルール。
- [Nanori](https://github.com/johnmorrisdotca/nanori) (名乗り), [demo](https://johnmorrisdotca.github.io/nanori/): Japanese names for test data.
  テストデータ用の日本人の名前。

**Icons & drawings / アイコンとイラスト**

- [Dougu Sports](https://github.com/johnmorrisdotca/dougu-sports) (道具), [demo](https://johnmorrisdotca.github.io/dougu-sports/): sports emblems and gear as SVG.
  SVG のスポーツのエンブレムと用具。
- [Hako Devices](https://github.com/johnmorrisdotca/hako-devices) (箱), [demo](https://johnmorrisdotca.github.io/hako-devices/): computer, phone and console drawings.
  コンピューター、携帯電話、ゲーム機の図。
- [Hata](https://github.com/johnmorrisdotca/hata) (旗), [demo](https://johnmorrisdotca.github.io/hata/): flags as SVG.
  SVG の旗。
- [Kamon Crests](https://github.com/johnmorrisdotca/kamon-crests) (家紋), [demo](https://johnmorrisdotca.github.io/kamon-crests/): Japanese family crests as SVG.
  日本の家紋を SVG で。
- [Kamon Font](https://github.com/johnmorrisdotca/kamon-font) (家紋フォント), [demo](https://johnmorrisdotca.github.io/kamon-font/): Japanese family crests as a font. Not on npm yet.
  日本の家紋を収録したフォント。npm ではまだ公開していません。
- [Koyomi Calendars](https://github.com/johnmorrisdotca/koyomi-calendars) (暦), [demo](https://johnmorrisdotca.github.io/koyomi-calendars/): calendar icons and calendars as SVG.
  SVG のカレンダーアイコンと月間カレンダー。

**Fonts / フォント**

- [Asanova](https://github.com/johnmorrisdotca/asanova) (アサノヴァ), [demo](https://johnmorrisdotca.github.io/asanova/): a single-case Latin and kana display font.
  欧文大文字とかなの見出し用書体。
- [Kamon Font](https://github.com/johnmorrisdotca/kamon-font) (家紋フォント), [demo](https://johnmorrisdotca.github.io/kamon-font/): Japanese family crests as a font. Not on npm yet.
  日本の家紋を収録したフォント。npm ではまだ公開していません。
- [Microma JP](https://github.com/johnmorrisdotca/michroma-jp) (ミクロマ), [demo](https://johnmorrisdotca.github.io/michroma-jp/): a wide Latin and kana display font.
  横長の欧文・かなの見出し用書体。
- [Moji Editor](https://github.com/johnmorrisdotca/moji-editor) (文字エディター), [demo](https://johnmorrisdotca.github.io/moji-editor/): an open-source glyph editor.
  フォントの字形を描くオープンソースのエディター。

**Sports / スポーツ**

- [Dougu Sports](https://github.com/johnmorrisdotca/dougu-sports) (道具), [demo](https://johnmorrisdotca.github.io/dougu-sports/): sports emblems and gear as SVG.
  SVG のスポーツのエンブレムと用具。
- [Kyogijo Stadiums](https://github.com/johnmorrisdotca/kyogijo-stadiums) (競技場), [demo](https://johnmorrisdotca.github.io/kyogijo-stadiums/): sports venues drawn to scale.
  縮尺どおりに描いた競技場。
- [Meigen Sports](https://github.com/johnmorrisdotca/meigen-sports) (名言), [demo](https://johnmorrisdotca.github.io/meigen-sports/): sports quotations and history.
  スポーツの名言と歴史。
- [Senshu Jerseys](https://github.com/johnmorrisdotca/senshu-jerseys) (選手), [demo](https://johnmorrisdotca.github.io/senshu-jerseys/): sports jerseys and kits as SVG.
  SVG のスポーツ用ジャージとユニフォーム。
- [Taisen Brackets](https://github.com/johnmorrisdotca/taisen-brackets) (対戦), [demo](https://johnmorrisdotca.github.io/taisen-brackets/): tournament brackets as SVG.
  SVG のトーナメント表。

**Space Program X**

- [Chikyu Earth](https://github.com/johnmorrisdotca/chikyu-earth) (地球), [demo](https://johnmorrisdotca.github.io/chikyu-earth/): a line-drawn globe.
  線画の地球儀。
- [Hoshi Stars](https://github.com/johnmorrisdotca/hoshi-stars) (星), [demo](https://johnmorrisdotca.github.io/hoshi-stars/): stars, constellations and sky maps.
  恒星、星座、星図。
- [Uchusen Rockets](https://github.com/johnmorrisdotca/uchusen-rockets) (宇宙船), [demo](https://johnmorrisdotca.github.io/uchusen-rockets/): rocket drawings and 3D views.
  ロケットの図と3D表示。
- [Wakusei Planets](https://github.com/johnmorrisdotca/wakusei-planets) (惑星), [demo](https://johnmorrisdotca.github.io/wakusei-planets/): the Sun, planets and moons.
  太陽、惑星、衛星。

**Games — board / ボードゲーム**

- [Domino](https://github.com/johnmorrisdotca/domino) (ドミノ), [demo](https://johnmorrisdotca.github.io/domino/): dominoes and Mexican Train.
  ドミノとメキシカントレイン。
- [Gunjin](https://github.com/johnmorrisdotca/gunjin) (軍人), [demo](https://johnmorrisdotca.github.io/gunjin/): hidden-rank strategy games.
  駒の階級を隠して遊ぶ戦略ゲーム。
- [Narabe](https://github.com/johnmorrisdotca/narabe) (並べ), [demo](https://johnmorrisdotca.github.io/narabe/): abstract board games on one engine.
  一つのエンジンで動くアブストラクトゲーム。
- [Sugoroku](https://github.com/johnmorrisdotca/sugoroku) (双六), [demo](https://johnmorrisdotca.github.io/sugoroku/): backgammon and its variants.
  バックギャモンとその派生ルール。
- [Tenka](https://github.com/johnmorrisdotca/tenka) (天下), [demo](https://johnmorrisdotca.github.io/tenka/): a conquest game on a real map.
  実際の地図で遊ぶ征服ゲーム。

**Games — cards & tiles / カードと牌のゲーム**

- [Fuda Cards](https://github.com/johnmorrisdotca/fuda-cards) (札), [demo](https://johnmorrisdotca.github.io/fuda-cards/): frames for collectible cards.
  コレクション用のカード枠。
- [Hitotsu](https://github.com/johnmorrisdotca/hitotsu) (一つ), [demo](https://johnmorrisdotca.github.io/hitotsu/): a coloured-card shedding game.
  色つきのカードを出し切るゲーム。
- [Jarajara](https://github.com/johnmorrisdotca/jarajara) (ジャラジャラ), [demo](https://johnmorrisdotca.github.io/jarajara/): mahjong tiles as SVG.
  SVG の麻雀牌。
- [Kumimoji](https://github.com/johnmorrisdotca/kumimoji) (組み文字), [demo](https://johnmorrisdotca.github.io/kumimoji/): a fast crossword tile game.
  文字タイルをクロスワードのように並べて速さを競うゲーム。
- [Toranpu](https://github.com/johnmorrisdotca/toranpu) (トランプ), [demo](https://johnmorrisdotca.github.io/toranpu/): playing cards and solitaire.
  トランプとソリティア。

**Games — puzzles / パズルゲーム**

- [Houseki](https://github.com/johnmorrisdotca/houseki) (宝石), [demo](https://johnmorrisdotca.github.io/houseki/): gem matching puzzles.
  宝石をそろえるパズル。
- [Jirai](https://github.com/johnmorrisdotca/jirai) (地雷), [demo](https://johnmorrisdotca.github.io/jirai/): minesweeper with no guessing.
  当てずっぽうに頼らず解けるマインスイーパー。
- [Karakuri](https://github.com/johnmorrisdotca/karakuri) (からくり), [demo](https://johnmorrisdotca.github.io/karakuri/): eight hyper-casual puzzles.
  手軽に遊べる8種類のパズル。
- [Kazu](https://github.com/johnmorrisdotca/kazu) (数), [demo](https://johnmorrisdotca.github.io/kazu/): Sudoku and other number puzzles.
  ナンプレなどの数字パズル。
- [Kyuubu](https://github.com/johnmorrisdotca/kyuubu) (キューブ), [demo](https://johnmorrisdotca.github.io/kyuubu/): a cube puzzle, 2×2 to 7×7.
  回して遊ぶキューブパズル（2×2〜7×7）。
- [Meikyuu](https://github.com/johnmorrisdotca/meikyuu) (迷宮), [demo](https://johnmorrisdotca.github.io/meikyuu/): mazes on grids of many shapes.
  さまざまな形のマスで作る迷路。
- [Suido](https://github.com/johnmorrisdotca/suido) (水道), [demo](https://johnmorrisdotca.github.io/suido/): a pipe puzzle.
  パイプをつなぐパズル。
- [Tobiishi](https://github.com/johnmorrisdotca/tobiishi) (飛び石), [demo](https://johnmorrisdotca.github.io/tobiishi/): peg solitaire.
  ペグ・ソリティア。
- [Tsunagi](https://github.com/johnmorrisdotca/tsunagi) (繋ぎ), [demo](https://johnmorrisdotca.github.io/tsunagi/): a connect-the-pairs puzzle.
  線をつなぐ論理パズル。

**Games — dice & random / ダイスと乱数**

- [Korokoro](https://github.com/johnmorrisdotca/korokoro) (コロコロ), [demo](https://johnmorrisdotca.github.io/korokoro/): dice and their odds.
  ダイスと出目の確率。
- [Tane](https://github.com/johnmorrisdotca/tane) (種), [demo](https://johnmorrisdotca.github.io/tane/): seeded random numbers.
  シード値で再現できる乱数。


**This package is SumiLabu Client.** All the demos share one header and footer and link to each other.

**このパッケージは SumiLabu Client です。** デモはすべて同じヘッダーとフッターを使っていて、どのデモからもほかのデモに移れます。
<!-- family:end -->

## Licence / ライセンス

[MIT](LICENSE) © John Morris
