
"use strict";

const fs = require("node:fs");
const path = require("node:path");

const file = path.join(
    __dirname,
    "validators",
    "resourcePackValidator.js"
);

let source = fs.readFileSync(file, "utf8");

const declaration = "const textures = definition.textures;";
const first = source.indexOf(declaration);
const second = source.indexOf(declaration, first + declaration.length);

if (first === -1 || second === -1) {
    throw new Error(
        `Se esperaban dos declaraciones de textures. Encontradas: ${
            [first, second].filter(position => position !== -1).length
        }`
    );
}

// Eliminar el segundo bloque antiguo hasta el cierre
// de la comprobación de render controllers.
const start = source.lastIndexOf(
    "// Texturas: Texture.default y Texture.overlay son alias.",
    second
);

const endMarker = "\n        }\n    }\n\n    return finish();";
const end = source.indexOf(endMarker, second);

if (start === -1 || end === -1) {
    throw new Error(
        "No se pudo identificar con seguridad el bloque antiguo. Archivo intacto."
    );
}

source = source.slice(0, start) + source.slice(end + 1);

new Function(source);

fs.writeFileSync(file, source, "utf8");

console.log("Bloque duplicado eliminado.");
console.log("Sintaxis JavaScript correcta.");
