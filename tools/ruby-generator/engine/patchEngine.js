"use strict";

const { isDeepStrictEqual } = require("node:util");

function cloneDocument(document) {
    return structuredClone(document);
}

function getParent(document, path) {
    if (!Array.isArray(path) || path.length === 0) {
        throw new Error("La ruta debe ser un array no vacío.");
    }

    let current = document;

    for (const segment of path.slice(0, -1)) {
        if (
            current === null ||
            typeof current !== "object" ||
            !Object.prototype.hasOwnProperty.call(current, segment)
        ) {
            throw new Error(`Ruta inexistente: ${path.join(".")}`);
        }

        current = current[segment];
    }

    if (current === null || typeof current !== "object") {
        throw new Error(`El padre de la ruta no es un objeto: ${path.join(".")}`);
    }

    return {
        parent: current,
        key: path[path.length - 1]
    };
}

function applyPatches(document, patches) {
    if (!document || typeof document !== "object") {
        throw new TypeError("El documento debe ser un objeto.");
    }

    if (!Array.isArray(patches)) {
        throw new TypeError("patches debe ser un array.");
    }

    const output = cloneDocument(document);
    const changes = [];

    for (let index = 0; index < patches.length; index++) {
        const patch = patches[index];

        try {
            if (!patch || typeof patch !== "object") {
                throw new Error("Instrucción de modificación inválida.");
            }

            const { op, path, value } = patch;
            const { parent, key } = getParent(output, path);
            const exists = Object.prototype.hasOwnProperty.call(parent, key);
            const oldValue = exists ? structuredClone(parent[key]) : undefined;

            if (op === "set") {
                parent[key] = structuredClone(value);

                changes.push({
                    operation: op,
                    path: [...path],
                    oldValue,
                    newValue: structuredClone(value)
                });

            } else if (op === "appendUnique") {
                if (!exists || !Array.isArray(parent[key])) {
                    throw new Error("El destino debe ser un array existente.");
                }

                if (parent[key].some(item => isDeepStrictEqual(item, value))) {
                    changes.push({
                        operation: op,
                        path: [...path],
                        status: "SKIPPED_DUPLICATE",
                        value: structuredClone(value)
                    });
                    continue;
                }

                parent[key].push(structuredClone(value));

                changes.push({
                    operation: op,
                    path: [...path],
                    value: structuredClone(value)
                });

            } else if (op === "removeValue") {
                if (!exists || !Array.isArray(parent[key])) {
                    throw new Error("El destino debe ser un array existente.");
                }

                const position = parent[key].findIndex(
                    item => isDeepStrictEqual(item, value)
                );

                if (position === -1) {
                    throw new Error("El valor que se quiere retirar no existe.");
                }

                const removed = parent[key].splice(position, 1)[0];

                changes.push({
                    operation: op,
                    path: [...path],
                    removed: structuredClone(removed)
                });

            } else if (op === "delete") {
                if (!exists) {
                    throw new Error("No se puede eliminar una propiedad inexistente.");
                }

                delete parent[key];

                changes.push({
                    operation: op,
                    path: [...path],
                    oldValue
                });

            } else {
                throw new Error(`Operación no reconocida: ${op}`);
            }

        } catch (error) {
            throw new Error(
                `Error en modificación ${index + 1}: ${error.message}`
            );
        }
    }

    return {
        document: output,
        changes
    };
}

module.exports = {
    applyPatches,
    cloneDocument
};