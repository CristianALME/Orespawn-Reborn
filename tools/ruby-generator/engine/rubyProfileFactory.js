"use strict";

const fs = require("node:fs");
const path = require("node:path");

const { readJsonc } = require("./jsoncReader");

const PROFILES_DIRECTORY = path.resolve(__dirname, "../profiles");

function createRubyProfile(vanillaIdentifier, behaviorRoot, resourceRoot) {
    const match = vanillaIdentifier.match(/^minecraft:([a-z0-9_]+)$/);

    if (!match) {
        throw new Error(`Identificador vanilla no compatible: ${vanillaIdentifier}`);
    }

    const mobName = match[1];
    const profileId = `ruby_${mobName}`;

    const behaviorEntity = `${mobName}.json`;
    const clientEntity = `${mobName}.entity.json`;

    const behaviorFile = path.join(behaviorRoot, behaviorEntity);
    const clientFile = path.join(resourceRoot, "entity", clientEntity);

    if (!fs.existsSync(behaviorFile)) {
        throw new Error(`No existe la entidad vanilla: ${behaviorFile}`);
    }

    if (!fs.existsSync(clientFile)) {
        throw new Error(`No existe la entidad visual vanilla: ${clientFile}`);
    }

    const document = readJsonc(behaviorFile);
    const entity = document["minecraft:entity"];

    if (entity?.description?.identifier !== vanillaIdentifier) {
        throw new Error(`El identificador del archivo no coincide con ${vanillaIdentifier}`);
    }

    const originalFamilies =
        entity.components?.["minecraft:type_family"]?.family;

    if (!Array.isArray(originalFamilies)) {
        throw new Error(`La entidad ${vanillaIdentifier} no tiene una familia válida.`);
    }

    const rubyFamilies = [...new Set([
        ...originalFamilies,
        "orespawn_ruby_ally"
    ])];

    return {
        id: profileId,
        name: `Ruby ${mobName.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase())}`,
        source: {
            behaviorEntity,
            clientEntity
        },
        identifier: `orespawn:${profileId}_generated`,
        patches: [{
            op: "set",
            path: [
                "minecraft:entity",
                "components",
                "minecraft:type_family",
                "family"
            ],
            value: rubyFamilies
        }]
    };
}

function saveRubyProfile(profile) {
    fs.mkdirSync(PROFILES_DIRECTORY, { recursive: true });

    const destination = path.join(
        PROFILES_DIRECTORY,
        `${profile.id}.js`
    );

    if (fs.existsSync(destination)) {
        throw new Error(`El perfil ya existe y no será sobrescrito: ${destination}`);
    }

    const content =
        '"use strict";\n\nmodule.exports = ' +
        JSON.stringify(profile, null, 2) +
        ';\n';

    fs.writeFileSync(destination, content, "utf8");

    return destination;
}

module.exports = {
    createRubyProfile,
    saveRubyProfile
};
