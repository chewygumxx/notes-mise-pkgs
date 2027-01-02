// SPDX-License-Identifier: (0BSD OR CC0-1.0)

import { readFileSync } from "node:fs";
import { Ajv } from "ajv";
import addFormats from "ajv-formats";
import vocabulary from "../docs/classification-tags.schema.json";
import schema from "../docs/mise-pkgs.schema.json";

export interface GithubMetadata {
    fetched_at: string;
    full_name: string;
    [key: string]: unknown;
}

export interface Entry {
    ctime: string;
    mtime: string;
    mise: {
        name: string;
        backends: string[];
        description: string | null;
        bins: string[];
        http_url: string;
    };
    github: GithubMetadata | null;
    classification: { tags: string[]; note?: string };
    cgxx: {
        pinned?: boolean;
        hidden?: boolean;
        appraisal?: number;
        tags?: string[];
        note?: string;
    };
}

const ajv = new Ajv({ allErrors: true, strict: true });
addFormats(ajv);
ajv.addSchema(vocabulary);
ajv.addSchema(schema);
const validate = ajv.getSchema<Entry[]>(schema.$id);
const validateGithub = ajv.getSchema<GithubMetadata>(
    `${schema.$id}#/definitions/github`,
);
if (!validate || !validateGithub) throw new Error("Schema compilation failed");

export function assertCatalogue(value: unknown): asserts value is Entry[] {
    if (!validate?.(value)) {
        throw new Error(
            `Invalid catalogue: ${ajv.errorsText(validate?.errors)}`,
        );
    }
    const entries = value as Entry[];
    const names = new Set<string>();
    for (const entry of entries) {
        if (names.has(entry.mise.name)) {
            throw new Error(`Duplicate mise name: ${entry.mise.name}`);
        }
        names.add(entry.mise.name);
        if (Date.parse(entry.mtime) < Date.parse(entry.ctime)) {
            throw new Error(`mtime precedes ctime: ${entry.mise.name}`);
        }
        if (
            entry.mise.http_url !==
            `https://mise-versions.jdx.dev/tools/${entry.mise.name}`
        ) {
            throw new Error(
                `Registry URL disagrees with name: ${entry.mise.name}`,
            );
        }
    }
}

export function readCatalogue(path: string): Entry[] {
    const value: unknown = JSON.parse(readFileSync(path, "utf8"));
    assertCatalogue(value);
    return value;
}

export function projectGithub(
    response: Record<string, unknown>,
    fetchedAt: string,
): GithubMetadata {
    // Copy only schema properties, excluding credentials and unrelated API data.
    const result: Record<string, unknown> = { fetched_at: fetchedAt };
    for (const key of Object.keys(schema.definitions.github.properties)) {
        if (key !== "fetched_at") result[key] = response[key];
    }
    if (response.license !== null && typeof response.license === "object") {
        const license = response.license as Record<string, unknown>;
        result.license = {
            spdx_id: license.spdx_id,
            name: license.name,
            url: license.url,
        };
    }
    if (!validateGithub?.(result)) {
        throw new Error(
            `Invalid GitHub response: ${ajv.errorsText(validateGithub?.errors)}`,
        );
    }
    return result as GithubMetadata;
}

export function upsert(
    entries: Entry[],
    mise: Entry["mise"],
    github: GithubMetadata,
    now: string,
): Entry[] {
    const previous = entries.find((entry) => entry.mise.name === mise.name);
    const entry: Entry = {
        ctime: previous?.ctime ?? now,
        mtime: now,
        mise,
        github,
        classification: previous?.classification ?? { tags: [] },
        cgxx: previous?.cgxx ?? {},
    };
    const result = previous
        ? entries.map((item) => (item === previous ? entry : item))
        : [...entries, entry];
    assertCatalogue(result);
    return result;
}
