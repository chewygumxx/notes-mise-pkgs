// SPDX-License-Identifier: (0BSD OR CC0-1.0)

import { afterEach, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { assertCatalogue } from "./catalogue";

const folders: string[] = [];
afterEach(() => {
    for (const folder of folders.splice(0))
        rmSync(folder, { recursive: true, force: true });
});

function fixture() {
    const folder = mkdtempSync(join(tmpdir(), "mise-catalogue-test-"));
    folders.push(folder);
    const response = {
        created_at: "2020-01-01T00:00:00Z",
        updated_at: "2020-01-01T00:00:00Z",
        name: "just",
        full_name: "casey/just",
        description: null,
        topics: [],
        html_url: "https://github.com/casey/just",
        archived: false,
        private: false,
        visibility: "public",
        pushed_at: null,
        open_issues_count: 0,
        stargazers_count: 1,
        license: null,
        language: null,
        default_branch: "main",
    };
    writeFileSync(join(folder, "repo.json"), JSON.stringify(response));
    writeFileSync(
        join(folder, "registry.json"),
        JSON.stringify({ short: "just", backends: ["aqua:casey/just"] }),
    );
    writeFileSync(
        join(folder, "gh"),
        '#!/bin/sh\n[ "$FAIL_GH" = 1 ] && exit 1\n/bin/cat "$FIXTURE/repo.json"\n',
        { mode: 0o755 },
    );
    writeFileSync(
        join(folder, "mise"),
        '#!/bin/sh\n/bin/cat "$FIXTURE/registry.json"\n',
        { mode: 0o755 },
    );
    const path = join(folder, "catalogue.json");
    const run = (extra: Record<string, string> = {}) =>
        Bun.spawnSync([process.execPath, resolve("scripts/github.ts")], {
            env: {
                ...process.env,
                PATH: `${folder}:${process.env.PATH}`,
                FIXTURE: folder,
                usage_owner: "casey",
                usage_repo: "just",
                usage_tool: "just",
                usage_catalogue: path,
                ...extra,
            },
            stdout: "pipe",
            stderr: "pipe",
        });
    return { path, run };
}

test("CLI creates and refreshes a valid catalogue while preserving annotations", () => {
    const { path, run } = fixture();
    expect(run().exitCode).toBe(0);
    const value = JSON.parse(readFileSync(path, "utf8"));
    assertCatalogue(value);
    value[0].cgxx = { note: "Human notes", appraisal: 0 };
    value[0].classification.tags = ["task-runner"];
    writeFileSync(path, JSON.stringify(value));
    const result = run();
    expect(result.exitCode).toBe(0);
    const updated = JSON.parse(readFileSync(path, "utf8"));
    assertCatalogue(updated);
    expect(updated).toHaveLength(1);
    expect(updated[0].ctime).toBe(value[0].ctime);
    expect(updated[0].cgxx).toEqual(value[0].cgxx);
    expect(updated[0].classification).toEqual(value[0].classification);
});

test("API failure, corrupt input, and lock contention preserve original bytes", () => {
    const { path, run } = fixture();
    writeFileSync(path, "[]\n");
    expect(run({ FAIL_GH: "1" }).exitCode).not.toBe(0);
    expect(readFileSync(path, "utf8")).toBe("[]\n");
    writeFileSync(path, "broken JSON\n");
    expect(run().exitCode).not.toBe(0);
    expect(readFileSync(path, "utf8")).toBe("broken JSON\n");
    writeFileSync(path, "[]\n");
    writeFileSync(`${path}.lock`, "busy");
    expect(run().exitCode).not.toBe(0);
    expect(readFileSync(path, "utf8")).toBe("[]\n");
    expect(readFileSync(`${path}.lock`, "utf8")).toBe("busy");
});

test("CLI rejects a registry mismatch and shell syntax without touching the file", () => {
    const { path, run } = fixture();
    writeFileSync(path, "[]\n");
    expect(run({ usage_tool: "unknown-tool" }).exitCode).not.toBe(0);
    expect(run({ usage_owner: "$(touch injected)" }).exitCode).not.toBe(0);
    expect(readFileSync(path, "utf8")).toBe("[]\n");
});

test("fetch mode emits only the GitHub object", () => {
    const { run } = fixture();
    const result = run({
        usage_tool: "",
        usage_catalogue: "data/mise-pkgs.json",
    });
    expect(result.exitCode).toBe(0);
    expect(JSON.parse(result.stdout.toString()).full_name).toBe("casey/just");
});
