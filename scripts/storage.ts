// SPDX-License-Identifier: (0BSD OR CC0-1.0)

import {
    closeSync,
    existsSync,
    mkdirSync,
    mkdtempSync,
    openSync,
    readFileSync,
    renameSync,
    rmSync,
    writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { assertCatalogue, type Entry } from "./catalogue";

export function updateCatalogue(
    path: string,
    update: (entries: Entry[]) => Entry[],
) {
    mkdirSync(dirname(path), { recursive: true });
    // Serialize task writers and detect manual edits made during the update.
    const lock = `${path}.lock`;
    const descriptor = openSync(lock, "wx");
    let temporary: string | undefined;
    try {
        const original = existsSync(path)
            ? readFileSync(path, "utf8")
            : undefined;
        const value: unknown =
            original === undefined ? [] : JSON.parse(original);
        assertCatalogue(value);
        const updated = update(value);
        assertCatalogue(updated);
        temporary = mkdtempSync(join(dirname(path), ".mise-pkgs-"));
        const output = join(temporary, "catalogue.json");
        writeFileSync(
            output,
            `${JSON.stringify(updated, null, 4).replaceAll("\u2014", "\\u2014")}\n`,
        );
        const current = existsSync(path)
            ? readFileSync(path, "utf8")
            : undefined;
        if (current !== original)
            throw new Error("Catalogue changed during update; retry");
        renameSync(output, path);
    } finally {
        if (temporary) rmSync(temporary, { recursive: true, force: true });
        closeSync(descriptor);
        rmSync(lock);
    }
}

export function commandJson(args: string[]): unknown {
    const result = Bun.spawnSync(args, {
        stdout: "pipe",
        stderr: "pipe",
        timeout: 30_000,
    });
    if (result.exitCode !== 0) {
        throw new Error(
            `${args[0]} failed: ${result.stderr.toString().trim() || result.exitCode}`,
        );
    }
    return JSON.parse(result.stdout.toString());
}
