
"use strict";

const fs = require("node:fs");
const path = require("node:path");

const SOURCES = require("./config/sources");
const { readJsonc } = require("./engine/jsoncReader");

const PROJECT_ROOT = SOURCES.project.root;
const VANILLA_ROOT = path.join(
    SOURCES.vanilla.root,
    SOURCES.vanilla.behaviorPack
);

const RUBY_ROOT = SOURCES.project.behaviorPack;
const PROFILE_DIR = path.join(__dirname, "profiles");

const CONFIG = {
    id: "ruby_zombie",
    name: "Ruby Zombie",
    vanillaFile: path.join(VANILLA_ROOT, "entities", "zombie.json"),
    rubyFile: path.join(RUBY_ROOT, "entities", "ruby_zombie.json"),
    outputFile: path.join(PROFILE_DIR, "ruby_zombie.js"),
    source: {
        behaviorEntity: "zombie.json",
        clientEntity: "zombie.entity.json"
    },
    identifier: "orespawn:ruby_zombie_generated"
};

function isObject(value) {
    return value !== null &&
        typeof value === "object" &&
        !Array.isArray(value);
}

function sameValue(a, b) {
    return JSON.stringify(a) === JSON.stringify(b);
}

function createPatches(original, modified, currentPath = []) {
    const patches = [];

    if (isObject(original) && isObject(modified)) {
        const keys = new Set([
            ...Object.keys(original),
            ...Object.keys(modified)
        ]);

        for (const key of keys) {
            const nextPath = [...currentPath, key];

            // El identificador lo controla el generador.
            if (
                nextPath.join(".") ===
                "minecraft:entity.description.identifier"
            ) {
                continue;
            }

            const originalHas = Object.hasOwn(original, key);
            const modifiedHas = Object.hasOwn(modified, key);

            if (!modifiedHas) {
                patches.push({
                    op: "delete",
                    path: nextPath
                });
                continue;
            }

            if (!originalHas) {
                patches.push({
                    op: "set",
                    path: nextPath,
                    value: modified[key]
                });
                continue;
            }

            const before = original[key];
            const after = modified[key];

            if (isObject(before) && isObject(after)) {
                patches.push(
                    ...createPatches(before, after, nextPath)
                );
                continue;
            }

            if (!sameValue(before, after)) {
                patches.push({
                    op: "set",
                    path: nextPath,
                    value: after
                });
            }
        }

        return patches;
    }

    if (!sameValue(original, modified)) {
        patches.push({
            op: "set",
            path: currentPath,
            value: modified
        });
    }

    return patches;
}

function main() {
    console.log("===== ORESPAWN PROFILE DERIVER =====");

    if (!fs.existsSync(CONFIG.vanillaFile)) {
        throw new Error(
            `No existe la entidad vanilla: ${CONFIG.vanillaFile}`
        );
    }

    if (!fs.existsSync(CONFIG.rubyFile)) {
        throw new Error(
            `No existe la entidad Ruby: ${CONFIG.rubyFile}`
        );
    }

    const vanilla = readJsonc(CONFIG.vanillaFile);
    const ruby = readJsonc(CONFIG.rubyFile);

    if (
        !vanilla["minecraft:entity"] ||
        !ruby["minecraft:entity"]
    ) {
        throw new Error("Documento de entidad no válido.");
    }

    const patches = createPatches(vanilla, ruby);

    const profile = {
        id: CONFIG.id,
        name: CONFIG.name,
        source: CONFIG.source,
        identifier: CONFIG.identifier,
        patches
    };

    fs.mkdirSync(PROFILE_DIR, { recursive: true });

    const content = [
        '"use strict";',
        "",
        "// Perfil generado automáticamente desde las diferencias vanilla/Ruby.",
        "// No modificar las entidades originales.",
        "",
        `module.exports = ${JSON.stringify(profile, null, 4)};`,
        ""
    ].join("\n");

    fs.writeFileSync(CONFIG.outputFile, content, "utf8");

    console.log(`Perfil: ${CONFIG.name}`);
    console.log(`Parches detectados: ${patches.length}`);
    console.log(`Archivo: ${CONFIG.outputFile}`);
    console.log("===== GENERACIÓN COMPLETADA =====");
}

try {
    main();
} catch (error) {
    console.error("\nERROR:", error.message);
    process.exitCode = 1;
}
