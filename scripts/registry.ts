// SPDX-License-Identifier: (0BSD OR CC0-1.0)

import type { Entry } from "./catalogue";

export function projectMise(value: Record<string, unknown>): Entry["mise"] {
    if (typeof value.short !== "string")
        throw new Error("Registry name is missing");
    return {
        name: value.short,
        backends: value.backends as string[],
        description: (value.description ?? null) as string | null,
        bins: (value.bins ?? []) as string[],
        http_url: `https://mise-versions.jdx.dev/tools/${value.short}`,
    };
}

export function syncRegistry(
    entries: Entry[],
    registry: Record<string, unknown>[],
    now: string,
): Entry[] {
    const incoming = registry.map(projectMise);
    const names = new Set<string>();
    const previous = new Map(entries.map((entry) => [entry.mise.name, entry]));
    const result = incoming.map((mise): Entry => {
        if (names.has(mise.name))
            throw new Error(`Duplicate registry name: ${mise.name}`);
        names.add(mise.name);
        const old = previous.get(mise.name);
        if (old) {
            return JSON.stringify(old.mise) === JSON.stringify(mise)
                ? old
                : { ...old, mise, mtime: now };
        }
        return {
            ctime: now,
            mtime: now,
            mise,
            github: null,
            classification: { tags: [] },
            cgxx: {},
        };
    });
    // Keep annotations for removed registry entries until explicitly reviewed.
    return [
        ...result,
        ...entries.filter((entry) => !names.has(entry.mise.name)),
    ];
}
