"use strict";

const path = require("node:path");
const SOURCES = require("./config/sources");
const { resolveClientEntity } = require("./engine/resourceResolver");

const resourceRoot = path.join(
    SOURCES.vanilla.root,
    SOURCES.vanilla.resourcePack
);

const clientEntityFile = path.join(
    resourceRoot,
    "entity",
    "creeper.entity.json"
);

const result = resolveClientEntity({
    resourceRoot,
    clientEntityFile
});

console.log("\n===== DEPENDENCIAS DEL CREEPER =====");
console.log("Entidad:", result.identifier);
console.log("Resumen:", result.summary);

for (const dependency of result.dependencies) {
    console.log(`[${dependency.category}] ${dependency.identifier}`);
    console.log(`  ${dependency.relativePath}`);
}

if (result.unresolved.length) {
    console.log("\n===== DEPENDENCIAS SIN RESOLVER =====");
    console.log(result.unresolved);
}

if (result.indexErrors.length) {
    console.log("\n===== ARCHIVOS CON ERRORES DE LECTURA =====");
    console.log(result.indexErrors);
}