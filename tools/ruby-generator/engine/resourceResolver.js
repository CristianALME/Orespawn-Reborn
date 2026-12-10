
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { readJsonc } = require("./jsoncReader");

function walkFiles(directory) {
    if (!fs.existsSync(directory)) return [];

    const result = [];

    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
        const fullPath = path.join(directory, entry.name);

        if (entry.isDirectory()) {
            result.push(...walkFiles(fullPath));
        } else if (/\.(json|jsonc)$/.test(entry.name)) {
            result.push(fullPath);
        }
    }

    return result;
}

function collectKeysByPrefix(document, prefix) {
    const identifiers = new Set();

    function visit(value) {
        if (!value || typeof value !== "object") return;

        if (Array.isArray(value)) {
            for (const child of value) visit(child);
            return;
        }

        for (const [key, child] of Object.entries(value)) {
            if (key.startsWith(prefix)) {
                identifiers.add(key);
            }

            visit(child);
        }
    }

    visit(document);
    return [...identifiers];
}



function collectGeometryIdentifiers(document) {
    const primary = new Set();
    const aliases = new Set();

    function addIdentifiers(value) {
        if (typeof value !== "string") return;

        const identifiers = value
            .split(":")
            .map(identifier => identifier.trim())
            .filter(identifier => identifier.startsWith("geometry."));

        if (identifiers.length === 0) return;

        // El primer identificador es la definición principal.
        primary.add(identifiers[0]);

        // Los siguientes son alias secundarios.
        for (const identifier of identifiers.slice(1)) {
            aliases.add(identifier);
        }
    }

    function visit(value) {
        if (!value || typeof value !== "object") return;

        if (Array.isArray(value)) {
            for (const entry of value) {
                visit(entry);
            }
            return;
        }

        if (value.description?.identifier) {
            addIdentifiers(value.description.identifier);
        }

        for (const [key, child] of Object.entries(value)) {
            addIdentifiers(key);
            visit(child);
        }
    }

    visit(document);

    // Si un identificador aparece como principal y alias,
    // siempre prevalece su definición principal.
    for (const identifier of primary) {
        aliases.delete(identifier);
    }

    return {
        primary: [...primary],
        aliases: [...aliases]
    };
}



/**
 * Construye un índice de recursos de Bedrock.
 * Conserva los identificadores originales y permite
 * resolver versiones como geometry.enderman.v1.8.
 */

function buildIndex(resourceRoot) {
    const directories = {
        geometry: {
            path: "models/entity",
            prefix: "geometry."
        },
        animations: {
            path: "animations",
            prefix: "animation."
        },
        animation_controllers: {
            path: "animation_controllers",
            prefix: "controller.animation."
        },
        render_controllers: {
            path: "render_controllers",
            prefix: "controller.render."
        }
    };

    const index = {
        geometry: new Map(),
        animations: new Map(),
        animation_controllers: new Map(),
        render_controllers: new Map()
    };

    // Índice auxiliar de alias geométricos.
    const geometryAliases = new Map();

    const errors = [];

    function addToIndex(target, identifier, file) {
        if (!target.has(identifier)) {
            target.set(identifier, []);
        }

        const files = target.get(identifier);

        if (!files.includes(file)) {
            files.push(file);
        }
    }

    for (const [category, config] of Object.entries(directories)) {
        const directory = path.join(resourceRoot, config.path);

        for (const file of walkFiles(directory)) {
            let document;

            try {
                document = readJsonc(file);
            } catch (error) {
                errors.push({
                    file,
                    error: error.message
                });
                continue;
            }

            if (category === "geometry") {
                const definitions = collectGeometryIdentifiers(document);

                for (const identifier of definitions.primary) {
                    addToIndex(index.geometry, identifier, file);
                }

                for (const identifier of definitions.aliases) {
                    addToIndex(geometryAliases, identifier, file);
                }

                continue;
            }

            const identifiers = collectKeysByPrefix(
                document,
                config.prefix
            );

            for (const identifier of identifiers) {
                addToIndex(index[category], identifier, file);
            }
        }
    }

    // Los alias solo se incorporan cuando no existe
    // ninguna definición principal para ese identificador.
    for (const [identifier, files] of geometryAliases) {
        if (!index.geometry.has(identifier)) {
            index.geometry.set(identifier, files);
        }
    }

    return {
        index,
        errors
    };
}


/**
 * Resuelve primero una coincidencia exacta.
 * Si no existe, busca una definición versionada.
 *
 * Ejemplo:
 * geometry.enderman -> geometry.enderman.v1.8
 */
function resolveIndexedIdentifier(index, category, identifier) {
    const categoryIndex = index[category];

    if (!categoryIndex || typeof identifier !== "string") {
        return null;
    }

    const exact = categoryIndex.get(identifier);

    if (exact?.length) {
        return {
            identifier,
            files: exact,
            exact: true
        };
    }

    const escaped = identifier.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    const versionPattern = new RegExp(
        `^${escaped}\\.v\\d+(?:\\.\\d+)*$`
    );

    const matches = [];

    for (const [candidate, files] of categoryIndex.entries()) {
        if (versionPattern.test(candidate)) {
            matches.push({
                identifier: candidate,
                files
            });
        }
    }

    if (matches.length === 1) {
        return {
            ...matches[0],
            exact: false
        };
    }

    if (matches.length > 1) {
        return {
            identifier,
            files: [],
            ambiguous: matches.map(match => match.identifier)
        };
    }

    return null;
}

/**
 * Resuelve únicamente archivos de textura reales.
 * Evita confundir una carpeta con una textura.
 */
function resolveTexture(resourceRoot, texturePath) {
    if (typeof texturePath !== "string" || !texturePath.trim()) {
        return null;
    }

    const normalized = texturePath
        .replace(/\\/g, "/")
        .replace(/^\/+/, "");

    const root = path.resolve(resourceRoot);
    const base = path.resolve(root, normalized);

    const candidates = [
        base,
        `${base}.png`,
        `${base}.tga`
    ];

    for (const file of candidates) {
        const relative = path.relative(root, file);

        if (
            relative.startsWith("..") ||
            path.isAbsolute(relative)
        ) {
            continue;
        }

        try {
            if (fs.existsSync(file) && fs.statSync(file).isFile()) {
                return file;
            }
        } catch {
            // Probar el siguiente candidato.
        }
    }

    return null;
}

function findDefinitionByIdentifier(document, identifier) {
    if (!document || typeof document !== "object") {
        return null;
    }

    if (
        Object.prototype.hasOwnProperty.call(document, identifier)
    ) {
        return document[identifier];
    }

    for (const value of Object.values(document)) {
        const result = findDefinitionByIdentifier(value, identifier);

        if (result !== null) return result;
    }

    return null;
}

/**
 * Extrae referencias a animaciones y controladores.
 * Reconoce claves y valores.
 */
function collectAnimationReferences(definition) {
    const references = new Set();

    const validPrefixes = [
        "animation.",
        "controller.animation."
    ];

    function addReference(value) {
        if (
            typeof value === "string" &&
            validPrefixes.some(prefix => value.startsWith(prefix))
        ) {
            references.add(value);
        }
    }

    function extractEntries(value) {
        if (typeof value === "string") {
            addReference(value);
            return;
        }

        if (Array.isArray(value)) {
            for (const entry of value) {
                extractEntries(entry);
            }
            return;
        }

        if (!value || typeof value !== "object") return;

        for (const [key, child] of Object.entries(value)) {
            addReference(key);
            extractEntries(child);
        }
    }

    function visit(value) {
        if (!value || typeof value !== "object") return;

        if (Array.isArray(value)) {
            for (const entry of value) visit(entry);
            return;
        }

        for (const [key, child] of Object.entries(value)) {
            if (key === "animations") {
                extractEntries(child);
            } else {
                visit(child);
            }
        }
    }

    visit(definition);

    return [...references];
}

function resolveClientEntity(options) {
    const { resourceRoot, clientEntityFile } = options || {};

    if (!resourceRoot || !clientEntityFile) {
        throw new Error("Faltan resourceRoot o clientEntityFile.");
    }

    const clientDocument = readJsonc(clientEntityFile);
    const clientEntity = clientDocument["minecraft:client_entity"];

    if (!clientEntity?.description) {
        throw new Error(
            "El archivo no contiene minecraft:client_entity.description."
        );
    }

    const description = clientEntity.description;
    const { index, errors: indexErrors } = buildIndex(resourceRoot);

    const dependencies = [];
    const unresolved = [];

    const dependencyKeys = new Set();
    const unresolvedKeys = new Set();

    const documentCache = new Map();
    const queue = [];
    const visited = new Set();

    const animationAliases = description.animations || {};

    function addUnresolved(entry) {
        const key = JSON.stringify(entry);

        if (unresolvedKeys.has(key)) return;

        unresolvedKeys.add(key);
        unresolved.push(entry);
    }

    function getDocument(file) {
        if (!documentCache.has(file)) {
            documentCache.set(file, readJsonc(file));
        }

        return documentCache.get(file);
    }

    function addDependency(category, requestedIdentifier) {
        const resolved = resolveIndexedIdentifier(
            index,
            category,
            requestedIdentifier
        );

        if (!resolved) {
            addUnresolved({
                category,
                identifier: requestedIdentifier,
                reason: "Definición no encontrada."
            });
            return false;
        }

        if (resolved.ambiguous) {
            addUnresolved({
                category,
                identifier: requestedIdentifier,
                reason: "Hay varias definiciones versionadas posibles.",
                candidates: resolved.ambiguous
            });
            return false;
        }

        if (!resolved.files || resolved.files.length === 0) {
            addUnresolved({
                category,
                identifier: requestedIdentifier,
                reason: "No se encontró el archivo de la definición."
            });
            return false;
        }

        if (resolved.files.length > 1) {
            addUnresolved({
                category,
                identifier: requestedIdentifier,
                resolvedIdentifier: resolved.identifier,
                reason: "Definición presente en varios archivos.",
                files: resolved.files
            });
            return false;
        }

        const actualIdentifier = resolved.identifier;
        const key = `${category}:${actualIdentifier}`;

        if (dependencyKeys.has(key)) return true;

        const file = resolved.files[0];

        const dependency = {
            category,
            identifier: actualIdentifier,
            requestedIdentifier,
            source: file,
            relativePath: path.relative(
                resourceRoot,
                file
            ).replace(/\\/g, "/")
        };

        dependencyKeys.add(key);
        dependencies.push(dependency);

        if (
            category === "animations" ||
            category === "animation_controllers"
        ) {
            queue.push(dependency);
        }

        return true;
    }

    function resolveAnimationReference(reference, parent) {
        if (typeof reference !== "string" || !reference.trim()) return;

        let identifier = reference;

        if (
            Object.prototype.hasOwnProperty.call(
                animationAliases,
                reference
            )
        ) {
            identifier = animationAliases[reference];
        }

        if (typeof identifier !== "string") {
            addUnresolved({
                category: "animation_alias",
                identifier: reference,
                parent,
                reason: "El destino del alias no es una cadena."
            });
            return;
        }

        let category;

        if (identifier.startsWith("animation.")) {
            category = "animations";
        } else if (identifier.startsWith("controller.animation.")) {
            category = "animation_controllers";
        } else {
            addUnresolved({
                category: "animation_alias",
                identifier: reference,
                parent,
                reason: "No se encontró un alias válido ni un identificador de animación."
            });
            return;
        }

        addDependency(category, identifier);
    }

    // 1. GEOMETRÍAS

    for (const identifier of Object.values(description.geometry || {})) {
        addDependency("geometry", identifier);
    }

    // 2. TEXTURAS

    for (const texturePath of Object.values(description.textures || {})) {
        const file = resolveTexture(resourceRoot, texturePath);

        if (!file) {
            addUnresolved({
                category: "texture",
                identifier: texturePath,
                reason: "Archivo de textura no encontrado."
            });
            continue;
        }

        const key = `texture:${texturePath}`;

        if (!dependencyKeys.has(key)) {
            dependencyKeys.add(key);

            dependencies.push({
                category: "texture",
                identifier: texturePath,
                source: file,
                relativePath: path.relative(
                    resourceRoot,
                    file
                ).replace(/\\/g, "/")
            });
        }
    }

    // 3. ANIMACIONES Y CONTROLADORES DIRECTOS

    for (const alias of Object.keys(animationAliases)) {
        resolveAnimationReference(alias, "client_entity");
    }

    // 4. CONTROLADORES DE RENDERIZADO

    for (const entry of description.render_controllers || []) {
        const identifiers = typeof entry === "string"
            ? [entry]
            : Object.keys(entry || {});

        for (const identifier of identifiers) {
            addDependency("render_controllers", identifier);
        }
    }

    // 5. RECORRIDO TRANSITIVO

    while (queue.length > 0) {
        const current = queue.shift();

        const visitKey = `${current.category}:${current.identifier}`;

        if (visited.has(visitKey)) continue;

        visited.add(visitKey);

        let document;

        try {
            document = getDocument(current.source);
        } catch (error) {
            addUnresolved({
                category: current.category,
                identifier: current.identifier,
                reason: "No se pudo leer el archivo de la dependencia.",
                error: error.message
            });
            continue;
        }

        const definition = findDefinitionByIdentifier(
            document,
            current.identifier
        );

        if (!definition) {
            addUnresolved({
                category: current.category,
                identifier: current.identifier,
                reason: "No se encontró la definición dentro del archivo."
            });
            continue;
        }

        const references = collectAnimationReferences(definition);

        for (const reference of references) {
            resolveAnimationReference(
                reference,
                current.identifier
            );
        }
    }

    // 6. RESULTADO

    const summary = {
        geometries: dependencies.filter(
            x => x.category === "geometry"
        ).length,

        textures: dependencies.filter(
            x => x.category === "texture"
        ).length,

        animations: dependencies.filter(
            x => x.category === "animations"
        ).length,

        animationControllers: dependencies.filter(
            x => x.category === "animation_controllers"
        ).length,

        renderControllers: dependencies.filter(
            x => x.category === "render_controllers"
        ).length,

        unresolved: unresolved.length
    };

    return {
        identifier: description.identifier,
        sourceEntity: clientEntityFile,
        resourceRoot,
        dependencies,
        unresolved,
        indexErrors,
        summary,
        traversal: {
            visitedResources: visited.size,
            pendingResources: queue.length
        }
    };
}

module.exports = {
    buildIndex,
    resolveClientEntity,
    findDefinitionByIdentifier,
    collectAnimationReferences,
    collectGeometryIdentifiers,
    resolveTexture,
    resolveIndexedIdentifier
};
