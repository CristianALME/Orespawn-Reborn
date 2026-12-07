"use strict";

/**
 * ORESPAWN REBORN
 * RUBY GENERATOR - ENTITY BUILDER v1.0
 *
 * Construye entidades Ruby a partir de referencias vanilla.
 * No modifica la fuente original.
 */

const { readJsonc } = require("./jsoncReader");

function cloneEntity(source) {
    return structuredClone(source);
}

function getEntityDefinition(document) {
    const entity = document?.["minecraft:entity"];

    if (!entity || typeof entity !== "object") {
        throw new Error(
            "El archivo no contiene una definición minecraft:entity."
        );
    }

    return entity;
}

function buildEntity(options) {
    const {
        sourceFile,
        identifier,
        profile
    } = options || {};

    if (!sourceFile) {
        throw new Error("Falta sourceFile.");
    }

    if (!identifier || !identifier.includes(":")) {
        throw new Error(
            "El identificador Ruby debe tener formato namespace:id."
        );
    }

    if (!profile || typeof profile !== "object") {
        throw new Error("Falta un perfil Ruby válido.");
    }

    const sourceDocument = readJsonc(sourceFile);
    const sourceEntity = getEntityDefinition(sourceDocument);

    const outputDocument = cloneEntity(sourceDocument);
    const outputEntity = getEntityDefinition(outputDocument);

    const originalIdentifier = sourceEntity.description?.identifier;

    if (!originalIdentifier) {
        throw new Error(
            "La entidad vanilla no tiene description.identifier."
        );
    }

    outputEntity.description.identifier = identifier;

    return {
        document: outputDocument,
        sourceIdentifier: originalIdentifier,
        outputIdentifier: identifier,
        profileName: profile.name || identifier,
        changes: [
            {
                type: "IDENTIFIER",
                from: originalIdentifier,
                to: identifier
            }
        ]
    };
}

module.exports = {
    buildEntity,
    cloneEntity,
    getEntityDefinition
};