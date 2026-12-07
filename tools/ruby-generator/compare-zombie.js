
"use strict";

const fs = require("node:fs");
const path = require("node:path");

const SOURCES = require("./config/sources");
const { readJsonc } = require("./engine/jsoncReader");

const PROJECT_ROOT = SOURCES.project.root;

const VANILLA_FILE = path.join(
    SOURCES.vanilla.root,
    SOURCES.vanilla.behaviorPack,
    "entities",
    "zombie.json"
);

const RUBY_FILE = path.join(
    PROJECT_ROOT,
    "Orespawn_BP",
    "entities",
    "ruby_zombie.json"
);

const OUTPUT_FILE = path.join(
    __dirname,
    "reports",
    "ruby-zombie-comparison.json"
);

function getEntity(document, file) {
    const entity = document["minecraft:entity"];

    if (!entity) {
        throw new Error(`No se encontró minecraft:entity en ${file}`);
    }

    return entity;
}

function compact(value) {
    const result = JSON.stringify(value);

    if (result === undefined) return null;

    return result.length > 180
        ? result.slice(0, 177) + "..."
        : result;
}

function compareValues(vanilla, ruby, currentPath, section, changes) {
    const vanillaObject =
        vanilla !== null &&
        typeof vanilla === "object" &&
        !Array.isArray(vanilla);

    const rubyObject =
        ruby !== null &&
        typeof ruby === "object" &&
        !Array.isArray(ruby);

    if (vanillaObject && rubyObject) {
        const keys = new Set([
            ...Object.keys(vanilla),
            ...Object.keys(ruby)
        ]);

        for (const key of keys) {
            const nextPath = `${currentPath}.${key}`;

            if (!Object.hasOwn(vanilla, key)) {
                changes.push({
                    section,
                    path: nextPath,
                    type: "ADDED",
                    vanilla: null,
                    ruby: compact(ruby[key])
                });
                continue;
            }

            if (!Object.hasOwn(ruby, key)) {
                changes.push({
                    section,
                    path: nextPath,
                    type: "REMOVED",
                    vanilla: compact(vanilla[key]),
                    ruby: null
                });
                continue;
            }

            compareValues(
                vanilla[key],
                ruby[key],
                nextPath,
                section,
                changes
            );
        }

        return;
    }

    if (JSON.stringify(vanilla) !== JSON.stringify(ruby)) {
        changes.push({
            section,
            path: currentPath,
            type: "MODIFIED",
            vanilla: compact(vanilla),
            ruby: compact(ruby)
        });
    }
}

function compareSection(vanilla, ruby, section) {
    const changes = [];

    compareValues(
        vanilla,
        ruby,
        section,
        section,
        changes
    );

    return changes;
}

function main() {
    console.log("\n===== COMPARADOR RUBY ZOMBIE =====");

    if (!fs.existsSync(VANILLA_FILE)) {
        throw new Error(`No existe el Zombie vanilla: ${VANILLA_FILE}`);
    }

    if (!fs.existsSync(RUBY_FILE)) {
        throw new Error(`No existe el Ruby Zombie: ${RUBY_FILE}`);
    }

    const vanillaDocument = readJsonc(VANILLA_FILE);
    const rubyDocument = readJsonc(RUBY_FILE);

    const vanilla = getEntity(vanillaDocument, VANILLA_FILE);
    const ruby = getEntity(rubyDocument, RUBY_FILE);

    const sections = [
        "description",
        "components",
        "component_groups",
        "events"
    ];

    const changes = [];

    for (const section of sections) {
        const sectionChanges = compareSection(
            vanilla[section] || {},
            ruby[section] || {},
            section
        );

        changes.push(...sectionChanges);

        const added = sectionChanges.filter(
            item => item.type === "ADDED"
        ).length;

        const removed = sectionChanges.filter(
            item => item.type === "REMOVED"
        ).length;

        const modified = sectionChanges.filter(
            item => item.type === "MODIFIED"
        ).length;

        console.log(`\n${section}:`);
        console.log("  Añadidos:", added);
        console.log("  Eliminados:", removed);
        console.log("  Modificados:", modified);
    }

    const report = {
        generator: "Orespawn Ruby Zombie Comparator",
        vanillaFile: VANILLA_FILE,
        rubyFile: RUBY_FILE,
        summary: {
            total: changes.length,
            added: changes.filter(x => x.type === "ADDED").length,
            removed: changes.filter(x => x.type === "REMOVED").length,
            modified: changes.filter(x => x.type === "MODIFIED").length
        },
        changes
    };

    fs.mkdirSync(path.dirname(OUTPUT_FILE), { recursive: true });

    fs.writeFileSync(
        OUTPUT_FILE,
        JSON.stringify(report, null, 2) + "\n",
        "utf8"
    );

    console.log("\n===== COMPARACIÓN COMPLETADA =====");
    console.log("Diferencias:", report.summary.total);
    console.log("Informe:", OUTPUT_FILE);
}

try {
    main();
} catch (error) {
    console.error("\nERROR:");
    console.error(error.stack || error.message);
    process.exitCode = 1;
}
