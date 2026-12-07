"use strict";

function validateEntity(document, expectedIdentifier) {
    const errors = [];
    const entity = document?.["minecraft:entity"];

    if (!entity || typeof entity !== "object" || Array.isArray(entity)) {
        return {
            valid: false,
            errors: ["No existe una definición minecraft:entity válida."]
        };
    }

    const description = entity.description;

    if (!description || typeof description !== "object") {
        errors.push("Falta minecraft:entity.description.");
    } else {
        const identifier = description.identifier;

        if (typeof identifier !== "string" || !identifier.includes(":")) {
            errors.push("El identificador no tiene formato namespace:id.");
        }

        if (expectedIdentifier && identifier !== expectedIdentifier) {
            errors.push(
                `Identificador incorrecto. Esperado: ${expectedIdentifier}. Recibido: ${identifier}.`
            );
        }
    }

    if (
        !entity.components ||
        typeof entity.components !== "object" ||
        Array.isArray(entity.components)
    ) {
        errors.push("Falta minecraft:entity.components o no es un objeto.");
    } else {
        const families = entity.components["minecraft:type_family"]?.family;

        if (!Array.isArray(families)) {
            errors.push("minecraft:type_family.family debe ser un array.");
        } else if (families.some(value => typeof value !== "string")) {
            errors.push("Todas las familias deben ser cadenas de texto.");
        }
    }

    for (const section of ["component_groups", "events"]) {
        const value = entity[section];

        if (
            value !== undefined &&
            (value === null || typeof value !== "object" || Array.isArray(value))
        ) {
            errors.push(`${section} debe ser un objeto.`);
        }
    }

    try {
        JSON.stringify(document);
    } catch (error) {
        errors.push(`El documento no puede serializarse: ${error.message}`);
    }

    return {
        valid: errors.length === 0,
        errors
    };
}

module.exports = { validateEntity };