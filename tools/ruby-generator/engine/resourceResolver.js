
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

/**
 * Las geometrías Bedrock no utilizan claves como identificadores.
 *
 * Su estructura es:
 * {
 *   "minecraft:geometry": [
 *     {
 *       "description": {
 *         "identifier": "geometry.zombie.baby"
 *       }
 *     }
 *   ]
 * }
 */

function collectGeometryIdentifiers(document) {
    const identifiers = new Set();

    function visit(value) {
        if (!value || typeof value !== "object") return;

        if (Array.isArray(value)) {
            for (const entry of value) {
                visit(entry);
            }

            return;
        }

        // Formato moderno: minecraft:geometry[].description.identifier
        if (Array.isArray(value["minecraft:geometry"])) {
            for (const geometry of value["minecraft:geometry"]) {
                const identifier = geometry?.description?.identifier;

                if (
                    typeof identifier === "string" &&
                    identifier.startsWith("geometry.")
                ) {
                    identifiers.add(identifier);
                }
            }
        }

        for (const [key, child] of Object.entries(value)) {
            // Formato de geometría con identificador como clave.
            if (key.startsWith("geometry.")) {
                identifiers.add(key);
            }

            visit(child);
        }
    }

    visit(document);

    return [...identifiers];
}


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

    const errors = [];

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

            const identifiers = category === "geometry"
                ? collectGeometryIdentifiers(document)
                : collectKeysByPrefix(document, config.prefix);

            for (const identifier of identifiers) {
                if (!index[category].has(identifier)) {
                    index[category].set(identifier, []);
                }

                index[category].get(identifier).push(file);
            }
        }
    }

    return { index, errors };
}

function resolveTexture(resourceRoot, texturePath) {
    const normalized = texturePath
        .replace(/\\/g, "/")
        .replace(/^\/+/, "");

    const base = path.join(resourceRoot, normalized);

    const candidates = [
        base,
        `${base}.png`,
        `${base}.tga`
    ];

    return candidates.find(file => fs.existsSync(file)) || null;
}

function findDefinitionByIdentifier(document, identifier) {
    if (!document || typeof document !== "object") {
        return null;
    }

    if (Object.prototype.hasOwnProperty.call(document, identifier)) {
        return document[identifier];
    }

    for (const value of Object.values(document)) {
        const result = findDefinitionByIdentifier(value, identifier);

        if (result !== null) {
            return result;
        }
    }

    return null;
}

function collectAnimationReferences(definition) {
    const references = [];

    function extractEntries(value) {
        if (typeof value === "string") {
            references.push(value);
            return;
        }

        if (Array.isArray(value)) {
            for (const entry of value) {
                extractEntries(entry);
            }

            return;
        }

        if (!value || typeof value !== "object") {
            return;
        }

        for (const key of Object.keys(value)) {
            references.push(key);
        }
    }

    function visit(value) {
        if (!value || typeof value !== "object") {
            return;
        }

        for (const [key, child] of Object.entries(value)) {
            if (key === "animations") {
                extractEntries(child);
            }

            visit(child);
        }
    }

    visit(definition);

    return [...new Set(references)];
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

    function addDependency(category, identifier, files) {
        if (!files || files.length === 0) {
            addUnresolved({
                category,
                identifier,
                reason: "Definición no encontrada."
            });

            return false;
        }

        if (files.length > 1) {
            addUnresolved({
                category,
                identifier,
                reason: "Definición duplicada.",
                files
            });

            return false;
        }

        const key = `${category}:${identifier}`;

        if (dependencyKeys.has(key)) {
            return true;
        }

        const file = files[0];

        const dependency = {
            category,
            identifier,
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
        if (typeof reference !== "string" || !reference.trim()) {
            return;
        }

        let identifier = reference;
        let category;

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

        const files = index[category].get(identifier);

        addDependency(category, identifier, files);
    }

    // 1. GEOMETRÍAS

    for (const identifier of Object.values(description.geometry || {})) {
        addDependency(
            "geometry",
            identifier,
            index.geometry.get(identifier)
        );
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
        } else {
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
    }

    // 3. ANIMACIONES Y CONTROLADORES DIRECTOS

    for (const alias of Object.keys(animationAliases)) {
        resolveAnimationReference(alias, "client_entity");
    }

    // 4. RENDER CONTROLLERS

    for (const entry of description.render_controllers || []) {
        const identifiers = typeof entry === "string"
            ? [entry]
            : Object.keys(entry || {});

        for (const identifier of identifiers) {
            addDependency(
                "render_controllers",
                identifier,
                index.render_controllers.get(identifier)
            );
        }
    }

    // 5. RECORRIDO TRANSITIVO

    while (queue.length > 0) {
        const current = queue.shift();

        const visitKey = `${current.category}:${current.identifier}`;

        if (visited.has(visitKey)) {
            continue;
        }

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
    collectGeometryIdentifiers
};
