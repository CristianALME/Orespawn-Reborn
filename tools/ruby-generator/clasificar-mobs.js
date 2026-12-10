const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "reports");
const input = path.join(root, "entity-catalog.json");

if (!fs.existsSync(input)) {
    throw new Error("No existe entity-catalog.json. Ejecuta primero catalogar-mobs.js");
}

const catalog = JSON.parse(fs.readFileSync(input, "utf8"));

const excludedFamilies = new Set([
    "projectile",
    "inanimate",
    "player"
]);

const explicitInclusions = {
    "minecraft:hoglin": {
        category: "hostile",
        reason: "Mob hostil confirmado en la lista de referencia"
    },
    "minecraft:zombie_villager": {
        category: "hostile",
        reason: "Mob hostil confirmado en la lista de referencia"
    },
    "minecraft:zombie_villager_v2": {
        category: "variant_implementation",
        parentIdentifier: "minecraft:zombie_villager",
        reason: "Implementación alternativa presente en los Samples oficiales"
    },
    "minecraft:piglin": {
        category: "neutral_adapted",
        reason: "Mob neutral incorporado voluntariamente para adaptación Ruby"
    }
};

function classify(entity) {
    const override = explicitInclusions[entity.identifier];

    if (override) {
        return { candidate: true, ...override };
    }

    const families = entity.families || [];
    const components = entity.components || [];

    if (entity.identifier === "minecraft:player") {
        return { candidate: false, reason: "Jugador" };
    }

    const excluded = families.find(f => excludedFamilies.has(f));

    if (excluded) {
        return {
            candidate: false,
            reason: `Familia excluida: ${excluded}`
        };
    }

    const hasHealth = components.includes("minecraft:health");
    const hasMovement = components.includes("minecraft:movement");
    const hasMobFamily = families.includes("mob");

    if (hasMobFamily || (hasHealth && hasMovement)) {
        return {
            candidate: true,
            category: "standard",
            reason: hasMobFamily ? "Familia mob" : "Tiene salud y movimiento"
        };
    }

    return {
        candidate: false,
        reason: "Pendiente de clasificación"
    };
}

const candidates = [];
const excluded = [];

for (const entity of catalog.entities) {
    const result = classify(entity);

    const entry = {
        identifier: entity.identifier,
        source: entity.source,
        clientEntity: entity.clientEntity,
        families: entity.families,
        components: entity.components,
        category: result.category || null,
        parentIdentifier: result.parentIdentifier || null,
        reason: result.reason
    };

    if (result.candidate) candidates.push(entry);
    else excluded.push(entry);
}

candidates.sort((a, b) => a.identifier.localeCompare(b.identifier));
excluded.sort((a, b) => a.identifier.localeCompare(b.identifier));

const countsByCategory = {};

for (const entity of candidates) {
    const category = entity.category || "unclassified";
    countsByCategory[category] = (countsByCategory[category] || 0) + 1;
}

const manifest = {
    generatedAt: new Date().toISOString(),
    sourceCatalog: "entity-catalog.json",
    explicitInclusions,
    totals: {
        candidates: candidates.length,
        excluded: excluded.length,
        categories: countsByCategory
    },
    candidates,
    excluded
};

fs.writeFileSync(
    path.join(root, "ruby-candidate-manifest.json"),
    JSON.stringify(manifest, null, 2),
    "utf8"
);

const report = [
    "ORESPAWN RUBY - CANDIDATOS",
    "=========================",
    "",
    `Candidatos: ${candidates.length}`,
    `Excluidos: ${excluded.length}`,
    "",
    "CANDIDATOS POR CATEGORIA:",
    ...Object.entries(countsByCategory).map(([name, count]) => `${name}: ${count}`),
    "",
    "CRIATURAS CANDIDATAS:",
    ...candidates.map(e =>
        `${e.identifier} | ${e.category} | ${e.clientEntity ? "RP OK" : "SIN RP"} | ${e.reason}`
    ),
    "",
    "ENTIDADES EXCLUIDAS:",
    ...excluded.map(e => `${e.identifier} | ${e.reason}`)
].join("\n");

fs.writeFileSync(
    path.join(root, "ruby-candidate-manifest.txt"),
    report,
    "utf8"
);

console.log(report);
console.log("\nManifiesto actualizado correctamente.");
