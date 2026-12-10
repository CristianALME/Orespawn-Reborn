"use strict";

const { parseJsonc } = require("./engine/jsoncReader");

const source = `
{
    // Comentario de prueba
    "id": "minecraft:creeper",
    "value": 2,
}
`;

const result = parseJsonc(source, "prueba");

console.log("Resultado:", result);
console.log("Identificador:", result.id);
console.log("Valor:", result.value);
