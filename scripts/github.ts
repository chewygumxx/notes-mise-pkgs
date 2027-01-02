// SPDX-License-Identifier: (0BSD OR CC0-1.0)

import { resolve } from "node:path";
import { type Entry, projectGithub, upsert } from "./catalogue";
import { projectMise } from "./registry";
import { commandJson, updateCatalogue } from "./storage";

function registry(name: string): Entry["mise"] {
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(name)) {
        throw new Error("--tool must be a mise registry name");
    }
    const value = commandJson(["mise", "registry", name, "--json"]) as Record<
        string,
        unknown
    >;
    // Never accept a fuzzy match or guess a tool name from the repository name.
    if (!value || value.short !== name)
        throw new Error(`Unknown mise registry name: ${name}`);
    return projectMise(value);
}

try {
    const owner = process.env.usage_owner ?? "";
    const repo = process.env.usage_repo ?? "";
    const tool = process.env.usage_tool;
    const path = process.env.usage_catalogue ?? "data/mise-pkgs.json";
    if (
        !/^[A-Za-z0-9][A-Za-z0-9-]*$/.test(owner) ||
        !/^[A-Za-z0-9_.-]+$/.test(repo) ||
        repo === "." ||
        repo === ".."
    ) {
        throw new Error(
            "Provide a GitHub owner and repository name via mise run gh:api:repo",
        );
    }
    if (!tool && path !== "data/mise-pkgs.json") {
        throw new Error("--catalogue requires --tool");
    }
    const mise = tool ? registry(tool) : undefined;
    const response = commandJson([
        "gh",
        "api",
        "--hostname",
        "github.com",
        "--method",
        "GET",
        "--header",
        "Accept: application/vnd.github+json",
        "--header",
        "X-GitHub-Api-Version: 2022-11-28",
        `repos/${owner}/${repo}`,
    ]);
    const github = projectGithub(
        response as Record<string, unknown>,
        new Date().toISOString(),
    );
    if (mise) {
        updateCatalogue(resolve(path), (entries) =>
            upsert(entries, mise, github, github.fetched_at),
        );
        console.error(`Updated ${mise.name} in ${path}`);
    } else {
        console.log(JSON.stringify(github, null, 4));
    }
} catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
}
