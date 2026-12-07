"use strict";

/**
 * ORESPAWN REBORN
 * RUBY GENERATOR - DIFF ENGINE v1.0
 *
 * Motor independiente de comparación estructural.
 * No modifica los objetos originales.
 */

function isObject(value) {
    return (
        value !== null &&
        typeof value === "object" &&
        !Array.isArray(value)
    );
}

function stableStringify(value) {
    if (Array.isArray(value)) {
        return `[${value.map(stableStringify).join(",")}]`;
    }

    if (isObject(value)) {
        const keys = Object.keys(value).sort();

        return `{${keys.map(key =>
            `${JSON.stringify(key)}:${stableStringify(value[key])}`
        ).join(",")}}`;
    }

    return JSON.stringify(value);
}

function valuesEqual(a, b) {
    return stableStringify(a) === stableStringify(b);
}

function compareStructures(reference, current) {
    const differences = [];

    function compare(oldValue, newValue, currentPath) {
        if (valuesEqual(oldValue, newValue)) {
            return;
        }

        if (isObject(oldValue) && isObject(newValue)) {
            const keys = new Set([
                ...Object.keys(oldValue),
                ...Object.keys(newValue)
            ]);

            for (const key of [...keys].sort()) {
                const oldExists = Object.prototype.hasOwnProperty.call(
                    oldValue,
                    key
                );

                const newExists = Object.prototype.hasOwnProperty.call(
                    newValue,
                    key
                );

                const nextPath = currentPath
                    ? `${currentPath}.${key}`
                    : key;

                if (!oldExists) {
                    differences.push({
                        type: "AÑADIDO",
                        path: nextPath,
                        oldValue: undefined,
                        newValue: newValue[key]
                    });
                    continue;
                }

                if (!newExists) {
                    differences.push({
                        type: "ELIMINADO",
                        path: nextPath,
                        oldValue: oldValue[key],
                        newValue: undefined
                    });
                    continue;
                }

                compare(
                    oldValue[key],
                    newValue[key],
                    nextPath
                );
            }

            return;
        }

        differences.push({
            type: "MODIFICADO",
            path: currentPath || "(raiz)",
            oldValue,
            newValue
        });
    }

    compare(reference, current, "");

    return {
        total: differences.length,
        differences
    };
}

module.exports = {
    compareStructures,
    valuesEqual
};
