"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const { applyPatches } = require("../engine/patchEngine");

test("set modifica una propiedad", () => {
    const source = { entity: { health: 20 } };
    const result = applyPatches(source, [
        { op: "set", path: ["entity", "health"], value: 100 }
    ]);

    assert.equal(result.document.entity.health, 100);
    assert.equal(source.entity.health, 20);
});

test("appendUnique añade elementos sin duplicarlos", () => {
    const source = { families: ["zombie"] };
    const result = applyPatches(source, [
        { op: "appendUnique", path: ["families"], value: "ruby_ally" },
        { op: "appendUnique", path: ["families"], value: "ruby_ally" }
    ]);

    assert.deepEqual(result.document.families, ["zombie", "ruby_ally"]);
    assert.equal(result.changes[1].status, "SKIPPED_DUPLICATE");
});

test("removeValue retira el elemento solicitado", () => {
    const result = applyPatches({ families: ["zombie", "monster"] }, [
        { op: "removeValue", path: ["families"], value: "monster" }
    ]);

    assert.deepEqual(result.document.families, ["zombie"]);
});

test("delete elimina una propiedad", () => {
    const result = applyPatches({ entity: { old: true } }, [
        { op: "delete", path: ["entity", "old"] }
    ]);

    assert.equal("old" in result.document.entity, false);
});

test("rechaza rutas inexistentes", () => {
    assert.throws(
        () => applyPatches({ entity: {} }, [
            { op: "set", path: ["missing", "health"], value: 100 }
        ]),
        /Ruta inexistente/
    );
});

test("rechaza operaciones desconocidas", () => {
    assert.throws(
        () => applyPatches({ entity: {} }, [
            { op: "explode", path: ["entity", "health"], value: 100 }
        ]),
        /Operación no reconocida/
    );
});

test("rechaza eliminar propiedades inexistentes", () => {
    assert.throws(
        () => applyPatches({ entity: {} }, [
            { op: "delete", path: ["entity", "missing"] }
        ]),
        /propiedad inexistente/
    );
});

test("no modifica el documento original", () => {
    const source = { entity: { families: ["zombie"] } };

    applyPatches(source, [
        { op: "appendUnique", path: ["entity", "families"], value: "ruby_ally" }
    ]);

    assert.deepEqual(source.entity.families, ["zombie"]);
});

test("un fallo no devuelve una modificación parcial", () => {
    const source = { entity: { health: 20 } };

    assert.throws(
        () => applyPatches(source, [
            { op: "set", path: ["entity", "health"], value: 100 },
            { op: "delete", path: ["entity", "missing"] }
        ]),
        /Error en modificación 2/
    );

    assert.equal(source.entity.health, 20);
});