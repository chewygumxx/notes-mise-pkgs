<!--
   -
   - ~chewygumxx/notes-mise-pkgs.git
   - ::: :/README.md
   -
   -->

# notes-mise-pkgs

This repository classifies and annotates development tools from the
[mise registry](https://mise-versions.jdx.dev/). The queryable collection is
[`data/mise-pkgs.json`](data/mise-pkgs.json), an array with one object per mise
registry name, including aliases exposed as separate registry entries.

The collection starts with the complete registry. The
[curated shortlist](docs/notes/mise-pkg-shortlist.md) records tools for later
review. Importing a registry entry does not imply endorsement or classification.

## Schema and classification

[`docs/mise-pkgs.schema.json`](docs/mise-pkgs.schema.json) defines each entry:

- `ctime` and `mtime`: entry creation and modification times in UTC, ending in
  `Z`.
- `mise`: registry name, ordered backends, description, executable names and
  URL.
- `github`: selected GitHub repository metadata, or `null` until fetched or when
  the project is hosted elsewhere. `fetched_at` records snapshot freshness;
  `created_at`, `updated_at` and `pushed_at` come from GitHub.
- `classification`: controlled tags and an optional rationale or evidence note.
- `cgxx`: your personal pin, visibility, appraisal, tags and notes. Automation
  preserves existing values and creates only an empty object for new entries.

The [controlled vocabulary](docs/classification-tags.schema.json) is a separate
JSON Schema, grouped by role, interface, workflow, lint scope, format scope and
database ecosystem. Entries can carry multiple tags. For example, `task-runner`,
`tui` and `ci` describe different facets. `lint/go`, `lint/json`, `fmt/kdl` and
`db/sqlite` describe supported inputs or ecosystems. They do not describe the
language a tool was implemented in. Use `linter` or `formatter` alongside the
corresponding scope tags. Assign workflow tags when a tool has an explicit role
in that workflow, rather than merely being executable there.

An empty tag array means the entry has not been classified. Unknown and
duplicate
tags fail validation. Add shared terms to the vocabulary schema deliberately;
keep personal terms in `cgxx.tags`, which supports optional `namespace:tag`
names.
Registry sync and GitHub enrichment preserve both sets of tags and their notes.

## Tasks

Install the development dependencies with `mise install` and `bun install`.
GitHub requests use the GitHub CLI's existing authentication (`gh auth login`).

Import or refresh the complete registry:

```sh
mise run catalogue:sync
```

This task uses `mise registry --json`. It adds new entries with `github: null`,
empty classification tags and empty personal notes. It refreshes existing `mise`
fields while preserving GitHub metadata, classifications, personal values and
creation times. Unchanged entries retain their modification times. Entries that
have disappeared from the installed mise registry are retained for manual
review.
The snapshot reflects the registry bundled with the installed mise version.

Fetch just the schema-compatible GitHub object to stdout:

```sh
mise run gh:api:repo casey just
```

Fetch and store it against an explicitly selected mise name:

```sh
mise run gh:api:repo casey just --tool just
mise run catalogue:validate
```

The aliases `json:gh:repo` and `json:repo` run the same task. Owner and
repository
may also come from `GITHUB_REPO_OWNER` and `GITHUB_REPO_NAME`. Repository names
are
not inferred from the checkout or a backend: backends can refer to installers or
binary mirrors rather than the upstream project. You choose the association.

Both sync and validation accept an optional catalogue path. The GitHub task
accepts `--catalogue PATH` with `--tool NAME`. Relative paths resolve from the
repository root. Updates validate the entire catalogue before replacing it
atomically. Failed requests or invalid input leave the original file intact.
Concurrent task writers are rejected by a sibling `.lock` file. If a process is
terminated without cleanup, remove that lock only after confirming no writer is
still running. GitHub enrichment performs one repository request per invocation;
it does not fetch all registry repositories automatically.

GitHub's `open_issues_count` includes pull requests. Missing descriptions,
languages, push times and licenses are represented by `null`. License metadata
uses GitHub's `spdx_id`, `name` and `url` fields; `NOASSERTION` is retained and
no
local license filepath is invented. Star and issue counts are snapshots.

## Queries and checks

Query by classification or compare selected repository metadata with `jq`:

```sh
jq '.[] | select(.classification.tags | index("task-runner"))' data/mise-pkgs.json
jq '.[] | {name: .mise.name, tags: .classification.tags, github: .github.full_name}' data/mise-pkgs.json
jq '[.[] | select(.github != null)] | sort_by(.github.stargazers_count) | reverse' data/mise-pkgs.json
jq '[.oneOf[].enum[]]' docs/classification-tags.schema.json
```

`mise run catalogue:validate` checks the schema, UTC timestamps, unique mise
names, registry URL consistency and timestamp ordering. `bun test` covers the
schema, sync preservation and GitHub update failures. `bun run check` also runs
the repository's standard lint and format checks.

<!-- vim:set expandtab shiftwidth=2 filetype=markdown foldlevel=3: -->
