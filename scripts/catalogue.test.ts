// SPDX-License-Identifier: (0BSD OR CC0-1.0)

import { expect, test } from "bun:test";
import {
    assertCatalogue,
    type Entry,
    projectGithub,
    upsert,
} from "./catalogue";
import { syncRegistry } from "./registry";

const now = "2026-11-16T00:00:00Z";
const later = "2026-11-17T00:00:00Z";
const source = { short: "just", backends: ["aqua:casey/just"] };
const raw = {
    created_at: now,
    updated_at: now,
    name: "repo.with_underscores-and-a-name-longer-than-39-characters",
    full_name:
        "owner/repo.with_underscores-and-a-name-longer-than-39-characters",
    description: null,
    topics: [],
    html_url: "https://github.com/owner/repo",
    archived: false,
    private: false,
    visibility: "public",
    pushed_at: null,
    open_issues_count: 2,
    stargazers_count: 5,
    license: null,
    default_branch: "main",
    language: null,
};

function entry(): Entry {
    return syncRegistry([], [source], now)[0];
}

test("GitHub projection accepts null fields and discards unrelated API data", () => {
    const value = projectGithub({ ...raw, permissions: { admin: true } }, now);
    expect(value.description).toBeNull();
    expect(value.license).toBeNull();
    expect(value).not.toHaveProperty("permissions");
    expect(value.full_name).toBe(raw.full_name);
});

test("GitHub license uses API fields and retains NOASSERTION", () => {
    const value = projectGithub(
        {
            ...raw,
            license: {
                spdx_id: "NOASSERTION",
                name: "Other",
                url: null,
                key: "other",
            },
        },
        now,
    );
    expect(value.license).toEqual({
        spdx_id: "NOASSERTION",
        name: "Other",
        url: null,
    });
    expect(() =>
        projectGithub({ ...raw, stargazers_count: -1 }, now),
    ).toThrow();
    const { created_at: _, ...incomplete } = raw;
    expect(() => projectGithub(incomplete, now)).toThrow();
});

test("schema rejects unknown fields, bad timestamps, and uncontrolled tags", () => {
    expect(() => assertCatalogue([{ ...entry(), typo: true }])).toThrow();
    expect(() =>
        assertCatalogue([{ ...entry(), ctime: "2026-11-16T00:00:00+00:00" }]),
    ).toThrow();
    expect(() =>
        assertCatalogue([{ ...entry(), ctime: "2026-02-30T00:00:00Z" }]),
    ).toThrow();
    expect(() =>
        assertCatalogue([
            { ...entry(), classification: { tags: ["invented"] } },
        ]),
    ).toThrow();
    expect(() =>
        assertCatalogue([
            { ...entry(), classification: { tags: ["tui", "tui"] } },
        ]),
    ).toThrow();
    const value = entry();
    value.classification.tags = [
        "task-runner",
        "tui",
        "ci",
        "lint/go",
        "lint/json",
        "fmt/kdl",
        "db/sqlite",
    ];
    expect(() => assertCatalogue([value])).not.toThrow();
});

test("catalogue rejects repeated names, mismatched URLs, and reversed timestamps", () => {
    expect(() => assertCatalogue([entry(), entry()])).toThrow(
        "Duplicate mise name",
    );
    const bad = entry();
    bad.mise.http_url = "https://mise-versions.jdx.dev/tools/other";
    expect(() => assertCatalogue([bad])).toThrow("Registry URL");
    expect(() => assertCatalogue([{ ...entry(), ctime: later }])).toThrow(
        "mtime precedes ctime",
    );
});

test("enrichment preserves personal values, classification, creation time, and other entries", () => {
    const original = entry();
    original.cgxx = {
        pinned: false,
        hidden: true,
        appraisal: 0,
        tags: ["try:soon"],
        note: "Keep this exactly",
    };
    original.classification = { tags: ["task-runner"], note: "Reviewed" };
    const other = syncRegistry([], [{ ...source, short: "other" }], now)[0];
    const updated = upsert(
        [original, other],
        original.mise,
        projectGithub(raw, later),
        later,
    );
    expect(updated[0].ctime).toBe(now);
    expect(updated[0].mtime).toBe(later);
    expect(updated[0].cgxx).toEqual(original.cgxx);
    expect(updated[0].classification).toEqual(original.classification);
    expect(updated[1]).toBe(other);
    expect(original.github).toBeNull();
});

test("registry sync preserves metadata and annotations and is idempotent", () => {
    const original = entry();
    original.cgxx = { note: "Human annotation" };
    original.classification.tags = ["task-runner"];
    original.github = projectGithub(raw, now);
    const unchanged = syncRegistry([original], [source], later);
    expect(unchanged).toEqual([original]);
    const changed = syncRegistry(
        unchanged,
        [{ ...source, description: "Updated" }],
        later,
    );
    expect(changed[0].ctime).toBe(now);
    expect(changed[0].mtime).toBe(later);
    expect(changed[0].github).toEqual(original.github);
    expect(changed[0].cgxx).toEqual(original.cgxx);
    expect(changed[0].classification).toEqual(original.classification);
    expect(syncRegistry(changed, [], later)).toEqual(changed);
});
