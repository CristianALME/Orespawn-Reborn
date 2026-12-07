"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const {
    compareStructures,
    valuesEqual
} = require("../engine/diffEngine");

test("Detecta una propiedad añadida", () => {
    const result = compareStructures(
        { health: 100 },
        { health: 100, damage: 15 }
    );

    assert.equal(result.total, 1);
    assert.equal(result.differences[0].type, "AÑADIDO");
    assert.equal(result.differences[0].path, "damage");
});

test("Detecta una propiedad eliminada", () => {
    const result = compareStructures(
        { health: 100, damage: 15 },
        { health: 100 }
    );

    assert.equal(result.total, 1);
    assert.equal(result.differences[0].type, "ELIMINADO");
    assert.equal(result.differences[0].path, "damage");
});

test("Detecta una propiedad modificada", () => {
    const result = compareStructures(
        { health: 100 },
        { health: 120 }
    );

    assert.equal(result.total, 1);
    assert.equal(result.differences[0].type, "MODIFICADO");
    assert.equal(result.differences[0].path, "health");
});

test("Detecta diferencias en objetos anidados", () => {
    const result = compareStructures(
        {
            components: {
                "minecraft:behavior.swell": {
                    priority: 1
                }
            }
        },
        {
            components: {
                "minecraft:behavior.swell": {
                    priority: 2
                }
            }
        }
    );

    assert.equal(result.total, 1);
    assert.equal(
        result.differences[0].path,
        "components.minecraft:behavior.swell.priority"
    );
});

test("Ignora el orden de las propiedades de objetos", () => {
    assert.equal(
        valuesEqual(
            { health: 100, damage: 15 },
            { damage: 15, health: 100 }
        ),
        true
    );
});

test("Respeta el orden de los arrays", () => {
    assert.equal(
        valuesEqual([1, 2, 3], [3, 2, 1]),
        false
    );
});

test("Detecta una mecánica vanilla eliminada", () => {
    const result = compareStructures(
        {
            "minecraft:behavior.swell": {
                priority: 1
            }
        },
        {}
    );

    assert.equal(result.total, 1);
    assert.equal(result.differences[0].type, "ELIMINADO");
    assert.equal(
        result.differences[0].path,
        "minecraft:behavior.swell"
    );
});

test("No modifica las estructuras originales", () => {
    const reference = {
        components: {
            health: 100
        }
    };

    const current = {
        components: {
            health: 150
        }
    };

    const oldSnapshot = JSON.stringify(reference);
    const newSnapshot = JSON.stringify(current);

    compareStructures(reference, current);

    assert.equal(JSON.stringify(reference), oldSnapshot);
    assert.equal(JSON.stringify(current), newSnapshot);
});

test("Una estructura idéntica no produce diferencias", () => {
    const result = compareStructures(
        { health: 100, damage: 15 },
        { health: 100, damage: 15 }
    );

    assert.equal(result.total, 0);
});
