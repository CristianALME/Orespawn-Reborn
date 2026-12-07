
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { readJsonc } = require("../engine/jsoncReader");
const { buildIndex } = require("../engine/resourceResolver");

function validateResourcePack(options) {
    const {
        resourceRoot,
        entityFile,
        expectedIdentifier
    } = options || {};

    if (!resourceRoot || !entityFile || !expectedIdentifier) {
        throw new Error(
            "Faltan resourceRoot, entityFile o expectedIdentifier."
        );
    }

    const errors = [];
    const warnings = [];

    function addError(category, identifier, message) {
        errors.push({ category, identifier, message });
    }

    if (!fs.existsSync(entityFile)) {
        return {
            valid: false,
            errors: [{
                category: "entity",
                identifier: entityFile,
                message: "No existe el archivo de entidad cliente."
            }],
            warnings: [],
            summary: {
                errors: 1,
                warnings: 0
            }
        };
    }

    if (!fs.existsSync(resourceRoot)) {
        throw new Error(`No existe el Resource Pack: ${resourceRoot}`);
    }

    let document;

    try {
        document = readJsonc(entityFile);
    } catch (error) {
        return {
            valid: false,
            errors: [{
                category: "json",
                identifier: entityFile,
                message: error.message
            }],
            warnings: [],
            summary: {
                errors: 1,
                warnings: 0
            }
        };
    }

    const clientEntity = document["minecraft:client_entity"];
    const description = clientEntity?.description;

    if (!description) {
        addError(
            "entity",
            entityFile,
            "Falta minecraft:client_entity.description."
        );

        return finish();
    }

    // ==========================================
    // 1. IDENTIFICADOR
    // ==========================================

    if (description.identifier !== expectedIdentifier) {
        addError(
            "identifier",
            description.identifier,
            `Se esperaba ${expectedIdentifier}.`
        );
    }

    // ==========================================
    // 2. ÍNDICE DE RECURSOS
    // ==========================================

    const { index, errors: indexErrors } = buildIndex(resourceRoot);

    for (const error of indexErrors) {
        addError(
            "resource_json",
            error.file,
            error.error
        );
    }

    function checkDefinition(category, identifier) {
        const files = index[category]?.get(identifier);

        if (!files || files.length === 0) {
            addError(
                category,
                identifier,
                "No se encontró la definición."
            );

            return;
        }

        if (files.length > 1) {
            addError(
                category,
                identifier,
                `Definición duplicada en ${files.length} archivos.`
            );
        }
    }

    // ==========================================
    // 3. GEOMETRÍAS
    // ==========================================

    for (const identifier of Object.values(description.geometry || {})) {
        checkDefinition("geometry", identifier);
    }

    // ==========================================
    // 4. TEXTURAS
    // ==========================================

    for (const [alias, texturePath] of Object.entries(
        description.textures || {}
    )) {
        if (typeof texturePath !== "string") {
            addError(
                "texture",
                alias,
                "La ruta de textura no es una cadena."
            );

            continue;
        }

        const normalized = texturePath
            .replace(/\\/g, "/")
            .replace(/^\/+/, "");

        const base = path.resolve(resourceRoot, normalized);

        const candidates = [
            base,
            `${base}.png`,
            `${base}.tga`
        ];

        const exists = candidates.some(file => {
            const relative = path.relative(
                path.resolve(resourceRoot),
                file
            );

            if (
                relative.startsWith("..") ||
                path.isAbsolute(relative)
            ) {
                return false;
            }

            return fs.existsSync(file);
        });

        if (!exists) {
            addError(
                "texture",
                texturePath,
                `No existe la textura del alias ${alias}.`
            );
        }
    }

    // ==========================================
    // 5. ANIMACIONES Y CONTROLADORES
    // ==========================================

    const aliases = description.animations || {};

    for (const [alias, identifier] of Object.entries(aliases)) {
        if (typeof identifier !== "string") {
            addError(
                "animation_alias",
                alias,
                "El destino del alias debe ser una cadena."
            );

            continue;
        }

        if (identifier.startsWith("animation.")) {
            checkDefinition("animations", identifier);
        } else if (identifier.startsWith("controller.animation.")) {
            checkDefinition("animation_controllers", identifier);
        } else {
            addError(
                "animation_alias",
                alias,
                `Identificador no reconocido: ${identifier}`
            );
        }
    }

    // ==========================================
    // 6. RENDER CONTROLLERS
    // ==========================================

    for (const entry of description.render_controllers || []) {
        const identifiers = typeof entry === "string"
            ? [entry]
            : Object.keys(entry || {});

        for (const identifier of identifiers) {
            checkDefinition("render_controllers", identifier);
        }
    }

    // ==========================================
    // 7. RESULTADO
    // ==========================================

    function finish() {
        return {
            valid: errors.length === 0,
            errors,
            warnings,
            summary: {
                errors: errors.length,
                warnings: warnings.length
            }
        };
    }

    return finish();
}

module.exports = {
    validateResourcePack
};
