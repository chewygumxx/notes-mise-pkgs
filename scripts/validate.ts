// SPDX-License-Identifier: (0BSD OR CC0-1.0)

import { readCatalogue } from "./catalogue";

try {
    const path = process.argv[2] ?? "data/mise-pkgs.json";
    const entries = readCatalogue(path);
    console.log(`Valid catalogue: ${entries.length} entries (${path})`);
} catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
}
