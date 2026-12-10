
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
    const checkedFiles = new Set();

    function addError(category, identifier, message, file = null) {
        errors.push({ category, identifier, message, file });
    }

    function addWarning(category, identifier, message, file = null) {
        warnings.push({ category, identifier, message, file });
    }

    function finish() {
        return {
            valid: errors.length === 0,
            errors,
            warnings,
            summary: {
                errors: errors.length,
                warnings: warnings.length,
                checkedFiles: checkedFiles.size
            }
        };
    }

    if (!fs.existsSync(entityFile)) {
        addError("entity", entityFile, "No existe el archivo de entidad cliente.");
        return finish();
    }

    if (!fs.existsSync(resourceRoot)) {
        throw new Error(`No existe el Resource Pack: ${resourceRoot}`);
    }

    let document;

    try {
        document = readJsonc(entityFile);
        checkedFiles.add(entityFile);
    } catch (error) {
        addError("json", entityFile, error.message);
        return finish();
    }

    const clientEntity = document["minecraft:client_entity"];
    const description = clientEntity?.description;

    if (!description || typeof description !== "object") {
        addError(
            "entity",
            entityFile,
            "Falta minecraft:client_entity.description."
        );
        return finish();
    }

    if (description.identifier !== expectedIdentifier) {
        addError(
            "identifier",
            description.identifier,
            `Se esperaba ${expectedIdentifier}.`,
            entityFile
        );
    }

    const { index, errors: indexErrors } = buildIndex(resourceRoot);

    for (const error of indexErrors) {
        addError("resource_json", error.file, error.error);
    }

    function checkDefinition(category, identifier) {
        const files = index[category]?.get(identifier);

        if (!files || files.length === 0) {
            addError(category, identifier, "No se encontrÃ³ la definiciÃ³n.");
            return null;
        }

        if (files.length > 1) {
            addError(
                category,
                identifier,
                `DefiniciÃ³n duplicada en ${files.length} archivos.`,
                files.join("; ")
            );
            return null;
        }

        return files[0];
    }

    function readResource(file, category, identifier) {
        try {
            const result = readJsonc(file);
            checkedFiles.add(file);
            return result;
        } catch (error) {
            addError(
                category,
                identifier,
                `No se pudo leer el recurso: ${error.message}`,
                file
            );
            return null;
        }
    }

    function findDefinition(document, identifier) {
        if (!document || typeof document !== "object") {
            return null;
        }

        if (Object.prototype.hasOwnProperty.call(document, identifier)) {
            return document[identifier];
        }

        for (const value of Object.values(document)) {
            if (!value || typeof value !== "object") continue;

            const result = findDefinition(value, identifier);

            if (result !== null) return result;
        }

        return null;
    }

    function resolveTexturePath(texturePath, category, identifier) {
        if (typeof texturePath !== "string" || !texturePath.trim()) {
            addError(category, identifier, "La ruta de textura no es vÃ¡lida.");
            return;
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

            return fs.existsSync(file) && fs.statSync(file).isFile();
        });

        if (!exists) {
            addError(
                category,
                texturePath,
                `No existe la textura referenciada por ${identifier}.`
            );
        }
    }

    // ==========================================
    // 1. IDENTIFICAR Y VALIDAR GEOMETRÃAS
    // ==========================================

    const geometryFiles = new Map();

    for (const identifier of Object.values(description.geometry || {})) {
        const file = checkDefinition("geometry", identifier);

        if (file) {
            geometryFiles.set(identifier, file);
        }
    }

    for (const [identifier, file] of geometryFiles) {
        const geometryDocument = readResource(
            file,
            "geometry",
            identifier
        );

        if (!geometryDocument) continue;

        let geometry = null;

        // Formato moderno: array minecraft:geometry.
        const modernGeometries = geometryDocument["minecraft:geometry"];

        if (Array.isArray(modernGeometries)) {
            geometry = modernGeometries.find(
                item => item?.description?.identifier === identifier
            );
        }

        // Formato antiguo: identificador como clave del objeto.
        if (!geometry) {
            geometry = findDefinition(geometryDocument, identifier);
        }

        if (!geometry || typeof geometry !== "object") {
            addError(
                "geometry_structure",
                identifier,
                "No se encontrÃ³ una definiciÃ³n de geometrÃ­a vÃ¡lida.",
                file
            );
            continue;
        }

        if (
            !Array.isArray(geometry.bones) ||
            geometry.bones.length === 0
        ) {
            addError(
                "geometry_structure",
                identifier,
                "La geometrÃ­a no contiene huesos vÃ¡lidos.",
                file
            );
        }
    }

    // ==========================================
    // 2. TEXTURAS DE LA ENTIDAD
    // ==========================================

    const entityTextures = description.textures || {};

    for (const [alias, texturePath] of Object.entries(entityTextures)) {
        resolveTexturePath(texturePath, "texture", alias);
    }

    // ==========================================
    // 3. ANIMACIONES Y CONTROLADORES
    // ==========================================

    const animationAliases = description.animations || {};
    const pending = [];
    const visited = new Set();

    for (const [alias, identifier] of Object.entries(animationAliases)) {
        if (typeof identifier !== "string") {
            addError(
                "animation_alias",
                alias,
                "El destino del alias debe ser una cadena."
            );
            continue;
        }

        let category;

        if (identifier.startsWith("animation.")) {
            category = "animations";
        } else if (identifier.startsWith("controller.animation.")) {
            category = "animation_controllers";
        } else {
            addError(
                "animation_alias",
                alias,
                `Identificador no reconocido: ${identifier}`
            );
            continue;
        }

        const file = checkDefinition(category, identifier);

        if (file) {
            pending.push({ category, identifier, file });
        }
    }

    while (pending.length > 0) {
        const current = pending.shift();
        const key = `${current.category}:${current.identifier}`;

        if (visited.has(key)) continue;
        visited.add(key);

        const animationDocument = readResource(
            current.file,
            current.category,
            current.identifier
        );

        if (!animationDocument) continue;

        const definition = findDefinition(
            animationDocument,
            current.identifier
        );

        if (!definition || typeof definition !== "object") {
            addError(
                current.category,
                current.identifier,
                "No se encontrÃ³ una definiciÃ³n vÃ¡lida.",
                current.file
            );
            continue;
        }

        function scanReferences(value) {
            if (!value || typeof value !== "object") return;

            for (const [property, child] of Object.entries(value)) {
                if (
                    property === "animations" &&
                    child &&
                    typeof child === "object"
                ) {
                    const references = Array.isArray(child)
                        ? child
                        : Object.keys(child);

                    for (const reference of references) {
                        if (typeof reference !== "string") continue;

                        let category;

                        if (reference.startsWith("animation.")) {
                            category = "animations";
                        } else if (
                            reference.startsWith("controller.animation.")
                        ) {
                            category = "animation_controllers";
                        }

                        if (!category) continue;

                        const referenceFile = checkDefinition(
                            category,
                            reference
                        );

                        if (referenceFile) {
                            pending.push({
                                category,
                                identifier: reference,
                                file: referenceFile
                            });
                        }
                    }
                }

                scanReferences(child);
            }
        }

        scanReferences(definition);
    }

    // ==========================================
    // 4. RENDER CONTROLLERS
    // ==========================================

    for (const entry of description.render_controllers || []) {
        const identifiers = typeof entry === "string"
            ? [entry]
            : Object.keys(entry || {});

        for (const identifier of identifiers) {
            const file = checkDefinition(
                "render_controllers",
                identifier
            );

            if (!file) continue;

            const renderDocument = readResource(
                file,
                "render_controller",
                identifier
            );

            if (!renderDocument) continue;

            const definition = findDefinition(
                renderDocument,
                identifier
            );

            if (!definition || typeof definition !== "object") {
                addError(
                    "render_controller",
                    identifier,
                    "No se encontrÃ³ una definiciÃ³n vÃ¡lida.",
                    file
                );
                continue;
            }

            // Texturas: resolver referencias directas y alias.
const textures = definition.textures;

function validateRenderTexture(reference) {
    if (typeof reference !== "string") return;

    if (reference.startsWith("Texture.")) {
        const alias = reference.slice("Texture.".length);
        const resolved = entityTextures[alias];

        if (typeof resolved === "string") {
            resolveTexturePath(
                resolved,
                "render_texture",
                identifier
            );
        } else {
            addError(
                "render_texture",
                identifier,
                `No existe el alias de textura: ${alias}`,
                file
            );
        }

        return;
    }

    resolveTexturePath(
        reference,
        "render_texture",
        identifier
    );
}

if (typeof textures === "string") {
    validateRenderTexture(textures);
} else if (Array.isArray(textures)) {
    for (const texture of textures) {
        validateRenderTexture(texture);
    }
}


            // Materiales: se conservan como referencias de Bedrock.
            if (
                definition.materials &&
                typeof definition.materials !== "object"
            ) {
                addError(
                    "render_material",
                    identifier,
                    "La propiedad materials tiene un formato invÃ¡lido.",
                    file
                );
            }

            
        }
    }

    return finish();
}

module.exports = {
    validateResourcePack
};