// SPDX-License-Identifier: (0BSD OR CC0-1.0)

import { resolve } from "node:path";
import { syncRegistry } from "./registry";
import { commandJson, updateCatalogue } from "./storage";

try {
    const path = resolve(process.argv[2] ?? "data/mise-pkgs.json");
    const registry = commandJson(["mise", "registry", "--json"]);
    if (
        !Array.isArray(registry) ||
        registry.length === 0 ||
        registry.some(
            (entry) =>
                !entry || typeof entry !== "object" || Array.isArray(entry),
        )
    )
        throw new Error("Expected a nonempty array from mise registry --json");
    const now = new Date().toISOString();
    updateCatalogue(path, (entries) => syncRegistry(entries, registry, now));
    console.log(`Synced ${registry.length} mise registry entries to ${path}`);
} catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
}
