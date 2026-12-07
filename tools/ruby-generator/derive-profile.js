
"use strict";

const fs = require("node:fs");
const path = require("node:path");

const SOURCES = require("./config/sources");
const { readJsonc } = require("./engine/jsoncReader");

const VANILLA_ROOT = path.join(
    SOURCES.vanilla.root,
    SOURCES.vanilla.behaviorPack
);

const RUBY_ROOT = SOURCES.project.behaviorPack;
const PROFILE_DIR = path.join(__dirname, "profiles");

const PROFILES = {
    ruby_zombie: {
        id: "ruby_zombie",
        name: "Ruby Zombie",
        vanillaFile: path.join(
            VANILLA_ROOT,
            "entities",
            "zombie.json"
        ),
        rubyFile: path.join(
            RUBY_ROOT,
            "entities",
            "ruby_zombie.json"
        ),
        source: {
            behaviorEntity: "zombie.json",
            clientEntity: "zombie.entity.json"
        },
        identifier: "orespawn:ruby_zombie_generated"
    },

    ruby_creeper: {
        id: "ruby_creeper",
        name: "Ruby Creeper",
        vanillaFile: path.join(
            VANILLA_ROOT,
            "entities",
            "creeper.json"
        ),
        rubyFile: path.join(
            RUBY_ROOT,
            "entities",
            "ruby_creeper.json"
        ),
        source: {
            behaviorEntity: "creeper.json",
            clientEntity: "creeper.entity.json"
        },
        identifier: "orespawn:ruby_creeper_generated"
    }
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
    const profileId = process.argv[2];

    if (!profileId || profileId === "--help") {
        console.log("===== ORESPAWN PROFILE DERIVER =====");
        console.log("");
        console.log("Uso:");
        console.log(
            "  node tools/ruby-generator/derive-profile.js <perfil>"
        );
        console.log("");
        console.log("Perfiles disponibles:");

        for (const profile of Object.values(PROFILES)) {
            console.log(`  ${profile.id} - ${profile.name}`);
        }

        return;
    }

    const config = PROFILES[profileId];

    if (!config) {
        throw new Error(
            `Perfil desconocido: ${profileId}`
        );
    }

    console.log("===== ORESPAWN PROFILE DERIVER =====");

    if (!fs.existsSync(config.vanillaFile)) {
        throw new Error(
            `No existe la entidad vanilla: ${config.vanillaFile}`
        );
    }

    if (!fs.existsSync(config.rubyFile)) {
        throw new Error(
            `No existe la entidad Ruby: ${config.rubyFile}`
        );
    }

    const vanilla = readJsonc(config.vanillaFile);
    const ruby = readJsonc(config.rubyFile);

    if (
        !vanilla["minecraft:entity"] ||
        !ruby["minecraft:entity"]
    ) {
        throw new Error(
            "Documento de entidad no válido."
        );
    }

    const vanillaIdentifier =
        vanilla["minecraft:entity"].description?.identifier;

    const rubyIdentifier =
        ruby["minecraft:entity"].description?.identifier;

    if (!vanillaIdentifier || !rubyIdentifier) {
        throw new Error(
            "No se encontró el identificador de alguna entidad."
        );
    }

    const patches = createPatches(vanilla, ruby);

    const profile = {
        id: config.id,
        name: config.name,
        source: config.source,
        identifier: config.identifier,
        patches
    };

    const outputFile = path.join(
        PROFILE_DIR,
        `${config.id}.js`
    );

    fs.mkdirSync(PROFILE_DIR, { recursive: true });

    const content = [
        '"use strict";',
        "",
        "// Perfil generado automáticamente desde las diferencias vanilla/Ruby.",
        `// Entidad vanilla: ${vanillaIdentifier}`,
        `// Entidad Ruby: ${rubyIdentifier}`,
        "// No modificar las entidades originales.",
        "",
        `module.exports = ${JSON.stringify(profile, null, 4)};`,
        ""
    ].join("\n");

    fs.writeFileSync(outputFile, content, "utf8");

    console.log(`Perfil: ${config.name}`);
    console.log(`Entidad vanilla: ${vanillaIdentifier}`);
    console.log(`Entidad Ruby: ${rubyIdentifier}`);
    console.log(`Parches detectados: ${patches.length}`);
    console.log(`Archivo: ${outputFile}`);
    console.log("===== GENERACIÓN COMPLETADA =====");
}

try {
    main();
} catch (error) {
    console.error("\nERROR:", error.message);
    process.exitCode = 1;
}
