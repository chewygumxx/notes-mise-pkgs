---
ctime: 2026-11-16
mtime: 2026-11-16
spdx: GPL-3.0-only
title: Regarding DevTool Schema
description:
tags:
---

<!--
   -
   - ~chewygumxx/notes-mise-pkgs.git
   - ::: :/schema-draft-notes.md
   -
   -->

# Regarding DevTool Schema

The completed collection schema lives at
[`../mise-pkgs.schema.json`](../mise-pkgs.schema.json). The controlled
vocabulary
lives at
[`../classification-tags.schema.json`](../classification-tags.schema.json).
The data document is an array; each object corresponds to one mise registry
name.

## Intrinsic timestamps

- `ctime`: when the catalogue entry was created.
- `mtime`: when the catalogue entry was changed.

All timestamps use ISO 8601 date and time in UTC, with a literal `Z` suffix.
GitHub timestamps retain their API names and are distinct from these entry
times.

## Mise registry

The full source is `mise registry --json`. A single entry is also obtainable
with
`mise registry NAME --json`.

- `mise.name`: the registry's `short` value and the unique entry identifier.
- `mise.backends`: backend identifiers, preserving registry preference order.
- `mise.description`: the registry description, or `null` if absent.
- `mise.bins`: executable names, or an empty array if absent.
- `mise.http_url`: `https://mise-versions.jdx.dev/tools/NAME`.

Registry aliases exposed as separate names remain separate entries. A backend
repository can be an installer or mirror, so GitHub associations are explicit.

## Classification and personal notes

`classification.tags` uses the controlled vocabulary: role, interface, workflow,
lint scope, format scope and database ecosystem. It starts empty until reviewed.
Optional `classification.note` records evidence or rationale. Scope tags
describe
supported inputs, not implementation language.

`cgxx` retains the original human-authored fields: `pinned`, `hidden`,
`appraisal`,
`tags` and `note`. Automated refreshes preserve them, including false and zero
values. No personal opinions are inferred from GitHub topics or popularity.

## GitHub metadata

`github` is `null` until fetched, or for projects hosted elsewhere. A populated
object contains the selected REST fields plus a local `fetched_at` timestamp.
GitHub nullable values stay nullable. License metadata comes from the repository
response, without a required local filepath. `open_issues_count` includes pull
requests; `pushed_at` describes a push rather than the last commit's authored
time.

The validator checks uniqueness by `mise.name` because JSON Schema's
`uniqueItems` compares entire objects rather than a single property.
