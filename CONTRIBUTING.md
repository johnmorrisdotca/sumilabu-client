# Contributing

Bug reports and ideas go in the [issues](https://github.com/johnmorrisdotca/sumilabu-client/issues).

## The rules

- **No runtime dependencies.** The package is plain TypeScript on Node's own `fetch`.
- **The server decides.** `src/rules.ts` repeats its limits so that a mistake can be named before it is sent. A number here never differs from the server's.
- **A refusal is returned, an outage is thrown, and telemetry never throws.**
- **Every export has TSDoc with an `@example`**, which `pnpm docs:check` compiles or runs.
- **One language to a docs page.** A guide in `docs/guides/` has its Japanese twin in `docs/guides/ja/`. The README holds both.
- **Ports.** 9100 to 9124: 9100 is the demo and 9101 the tests.

## Commands

```sh
pnpm install
pnpm check         # lint, build, types, tests with coverage floors, the family's standard
pnpm docs:check    # the guides and every example
pnpm test:usage    # the package as npm packs it, installed somewhere else
pnpm test:demo     # the demo on a phone and a desk, with axe
pnpm dev           # the demo and docs at http://127.0.0.1:9100/
```

Add a line to `CHANGELOG.md` under **Unreleased** for every change.

## Releasing

Bump `package.json` and `CITATION.cff`, move the changelog's Unreleased block under the version, push, and wait for CI. Then run the Release workflow from `main`. It publishes by npm trusted publishing, which names `release.yml`.
