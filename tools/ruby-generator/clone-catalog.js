
"use strict";

const fs = require("node:fs");
const path = require("node:path");

const SOURCES = require("./config/sources");
const { readJsonc } = require("./engine/jsoncReader");
const { resolveClientEntity } = require("./engine/resourceResolver");
const { buildResourcePack } = require("./engine/resourcePackBuilder");

const MANIFEST_FILE = path.join(
    __dirname,
    "reports",
    "ruby-candidate-manifest.json"
);

const OUTPUT_ROOT = process.env.RUBY_OUTPUT_ROOT
    ? path.resolve(process.env.RUBY_OUTPUT_ROOT)
    : path.join(__dirname, "output", "catalog-clones");

// ÚNICAS criaturas que queremos copiar.
const REQUIRED = new Set([
    // Mobs únicos: proyectiles
    "minecraft:breeze",
    "minecraft:ghast",
    "minecraft:blaze",
    "minecraft:shulker",

    // Mobs únicos: cuerpo a cuerpo
    "minecraft:creeper",
    "minecraft:phantom",
    "minecraft:silverfish",
    "minecraft:vex",
    "minecraft:creaking",
    "minecraft:hoglin",
    "minecraft:endermite",
    "minecraft:bee",
    "minecraft:wolf",

    // Mobs únicos: especiales
    "minecraft:warden",
    "minecraft:enderman",

    // Nautilos
    "minecraft:nautilus",

    // Arañas
    "minecraft:spider",
    "minecraft:cave_spider",

    // Piglins
    "minecraft:piglin",
    "minecraft:piglin_brute",

    // Guardianes
    "minecraft:guardian",
    "minecraft:elder_guardian",

    // Slimes
    "minecraft:slime",
    "minecraft:magma_cube",

    // Maleantes
    "minecraft:pillager",
    "minecraft:vindicator",
    "minecraft:ravager",
    "minecraft:evocation_illager",
    "minecraft:witch",

    // Esqueletos
    "minecraft:skeleton"
]);

// No regenerar criaturas que ya existen.
const PROTECTED = new Set([
    "minecraft:creeper",
    "minecraft:zombie"
]);

// Exclusiones definitivas.
const EXCLUDED = new Set([
    "minecraft:ender_dragon",
    "minecraft:zombie_villager_v2"
]);

function ensureDirectory(directory) {
    fs.mkdirSync(directory, { recursive: true });
}

function readManifest() {
    if (!fs.existsSync(MANIFEST_FILE)) {
        throw new Error(
            `No existe el manifiesto: ${MANIFEST_FILE}`
        );
    }

    return readJsonc(MANIFEST_FILE);
}

function getMobName(identifier) {
    const parts = identifier.split(":");

    if (parts.length !== 2 || !parts[1]) {
        throw new Error(
            `Identificador de criatura inválido: ${identifier}`
        );
    }

    return parts[1];
}

function getRubyIdentifier(identifier) {
    return `orespawn:ruby_${getMobName(identifier)}`;
}

function resolveVanillaPath(relativePath, packName) {
    const normalized = relativePath.replace(/\\/g, "/");
    const prefix = `${packName}/`;

    if (!normalized.startsWith(prefix)) {
        throw new Error(
            `Ruta fuera del pack esperado: ${relativePath}`
        );
    }

    const packRoot = path.resolve(
        SOURCES.vanilla.root,
        SOURCES.vanilla[
            packName === "behavior_pack"
                ? "behaviorPack"
                : "resourcePack"
        ]
    );

    const result = path.resolve(
        packRoot,
        normalized.slice(prefix.length)
    );

    const relative = path.relative(packRoot, result);

    if (
        relative.startsWith("..") ||
        path.isAbsolute(relative)
    ) {
        throw new Error(`Ruta insegura: ${relativePath}`);
    }

    return result;
}

function replaceEntityIdentifier(
    document,
    expectedIdentifier,
    rubyIdentifier
) {
    const definition = document["minecraft:entity"];

    if (!definition || !definition.description) {
        throw new Error(
            "No se encontró minecraft:entity.description."
        );
    }

    if (
        definition.description.identifier !== expectedIdentifier
    ) {
        throw new Error(
            `Identificador original inesperado: ${definition.description.identifier}`
        );
    }

    definition.description.identifier = rubyIdentifier;

    return document;
}

function writeJson(file, document) {
    ensureDirectory(path.dirname(file));

    fs.writeFileSync(
        file,
        `${JSON.stringify(document, null, 2)}\n`,
        "utf8"
    );
}

function walkFiles(directory) {
    if (!fs.existsSync(directory)) {
        return [];
    }

    const result = [];

    for (const entry of fs.readdirSync(directory, {
        withFileTypes: true
    })) {
        const absolute = path.join(directory, entry.name);

        if (entry.isDirectory()) {
            result.push(...walkFiles(absolute));
        } else if (/\.(json|jsonc)$/i.test(entry.name)) {
            result.push(absolute);
        }
    }

    return result;
}

function collectDefinitions(document, mobName, mappings) {
    const prefixes = {
        geometry: "geometry.",
        animations: "animation.",
        animation_controllers: "controller.animation.",
        render_controllers: "controller.render."
    };

    function add(category, identifier) {
        if (typeof identifier !== "string") return;

        const prefix = prefixes[category];
        if (!prefix) return;

        const identifiers = category === "geometry"
            ? identifier.split(":").map(value => value.trim())
            : [identifier];

        for (const id of identifiers) {
            if (!id.startsWith(prefix)) continue;

            const rubyIdentifier = id.replace(
                prefix,
                `${prefix}ruby_${mobName}.`
            );

            mappings.set(id, rubyIdentifier);
        }
    }

    // Geometrías modernas.
    const geometries = document["minecraft:geometry"];

    if (Array.isArray(geometries)) {
        for (const geometry of geometries) {
            add(
                "geometry",
                geometry?.description?.identifier
            );
        }
    }

    // Geometrías antiguas: geometry.spider directamente
    // como propiedad de primer nivel del documento.
    for (const identifier of Object.keys(document)) {
        add("geometry", identifier);
    }

    // Animaciones y controladores.
    for (const [category, property] of [
        ["animations", "animations"],
        ["animation_controllers", "animation_controllers"],
        ["render_controllers", "render_controllers"]
    ]) {
        const definitions = document[property];

        if (definitions && typeof definitions === "object") {
            for (const identifier of Object.keys(definitions)) {
                add(category, identifier);
            }
        }
    }
}

function rewriteIdentifier(value, mappings) {
    if (typeof value !== "string") return value;

    if (mappings.has(value)) {
        return mappings.get(value);
    }

    // También transforma identificadores compuestos:
    // geometry.spider:geometry.humanoid
    if (value.includes(":")) {
        return value.split(":").map(part => {
            const identifier = part.trim();
            const replacement = mappings.get(identifier);

            return replacement || part;
        }).join(":");
    }

    return value;
}

function rewriteReferences(value, mappings) {
    if (Array.isArray(value)) {
        return value.map(item =>
            rewriteReferences(item, mappings)
        );
    }

    if (!value || typeof value !== "object") {
        return rewriteIdentifier(value, mappings);
    }

    const result = {};

    for (const [key, child] of Object.entries(value)) {
        const newKey = rewriteIdentifier(key, mappings);

        result[newKey] = rewriteReferences(child, mappings);
    }

    return result;
}

function isolateResourceIdentifiers(resourceRoot, mobName) {
    const files = walkFiles(resourceRoot);
    const documents = [];

    for (const file of files) {
        let document;

        try {
            document = readJsonc(file);
        } catch (error) {
            throw new Error(
                `No se pudo leer ${file}: ${error.message}`
            );
        }

        documents.push({ file, document });
    }

    const mappings = new Map();

    // Primera pasada: descubrir todas las definiciones.
    for (const entry of documents) {
        collectDefinitions(
            entry.document,
            mobName,
            mappings
        );
    }

    // Segunda pasada: cambiar definiciones y referencias.
    for (const entry of documents) {
        const rewritten = rewriteReferences(
            entry.document,
            mappings
        );

        writeJson(entry.file, rewritten);
    }

    return {
        files: files.length,
        identifiers: mappings.size
    };
}


function cloneCandidate(candidate) {
    const originalIdentifier = candidate.identifier;
    const mobName = getMobName(originalIdentifier);
    const rubyIdentifier = getRubyIdentifier(originalIdentifier);

    const behaviorSource = resolveVanillaPath(
        candidate.source,
        "behavior_pack"
    );

    const clientEntitySource = resolveVanillaPath(
        candidate.clientEntity,
        "resource_pack"
    );

    if (!fs.existsSync(behaviorSource)) {
        throw new Error(
            `No existe el BP original: ${behaviorSource}`
        );
    }

    if (!fs.existsSync(clientEntitySource)) {
        throw new Error(
            `No existe el RP original: ${clientEntitySource}`
        );
    }

    const outputDirectory = path.join(
        OUTPUT_ROOT,
        mobName
    );

    const behaviorOutput = path.join(
        outputDirectory,
        "behavior_pack",
        "entities",
        `${mobName}.json`
    );

    const resourceOutput = path.join(
        outputDirectory,
        "resource_pack"
    );

    const document = readJsonc(behaviorSource);

    replaceEntityIdentifier(
        document,
        originalIdentifier,
        rubyIdentifier
    );

    writeJson(behaviorOutput, document);

    const resourceRoot = path.resolve(
        SOURCES.vanilla.root,
        SOURCES.vanilla.resourcePack
    );

    const resolved = resolveClientEntity({
        resourceRoot,
        clientEntityFile: clientEntitySource
    });

    const externalDependencies = resolved.unresolved || [];

if (externalDependencies.length > 0) {
    console.warn(
        `[INFO] ${originalIdentifier}: se conservarán referencias vanilla externas:`,
        JSON.stringify(externalDependencies)
    );
}

    if (resolved.indexErrors?.length) {
        throw new Error(
            `Errores del índice: ${resolved.indexErrors.length}`
        );
    }

    const resourceBuild = buildResourcePack({
        resourceRoot,
        clientEntityFile: clientEntitySource,
        dependencies: resolved.dependencies,
        identifier: rubyIdentifier,
        outputDirectory: resourceOutput,
        textureDirectory: `textures/entity/ruby/${mobName}`
    });

    const clientEntityOutput = path.join(
        resourceOutput,
        "entity",
        `ruby_${mobName}.entity.json`
    );

    if (!fs.existsSync(clientEntityOutput)) {
        throw new Error(
            `No se encontró la entidad cliente generada: ${clientEntityOutput}`
        );
    }

    const isolation = isolateResourceIdentifiers(
        resourceOutput,
        mobName
    );

    return {
        originalIdentifier,
        rubyIdentifier,
        behaviorOutput,
        resourceOutput,
        dependencies: resolved.dependencies.length,
        externalDependencies,
        resourceFiles: isolation.files,
        isolatedIdentifiers: isolation.identifiers,
        resourceBuild
    };
}

async function main() {
    const manifest = readManifest();
    const candidates = manifest.candidates || [];

    const foundRequired = new Set();

    const report = {
        generatedAt: new Date().toISOString(),
        manifest: MANIFEST_FILE,

        requested: REQUIRED.size,
        totalCandidates: candidates.length,

        generated: 0,
        failed: 0,

        excluded: [],
        protected: [],
        notRequired: [],
        missingFromManifest: [],

        results: [],
        errors: []
    };

    for (const candidate of candidates) {
        const identifier = candidate.identifier;

        // Ignorar cualquier mob que no hayamos solicitado.
        if (!REQUIRED.has(identifier)) {
            report.notRequired.push(identifier);
            continue;
        }

        foundRequired.add(identifier);

        // No tocar criaturas existentes.
        if (PROTECTED.has(identifier)) {
            report.protected.push(identifier);
            console.log(`[PROTEGIDO] ${identifier}`);
            continue;
        }

        // Exclusiones definitivas.
        if (EXCLUDED.has(identifier)) {
            report.excluded.push(identifier);
            continue;
        }

        try {
            const result = cloneCandidate(candidate);

            report.generated++;

            report.results.push({
                identifier,
                status: "generated",
                ...result
            });

            console.log(`[OK] ${identifier}`);
        } catch (error) {
            report.failed++;

            report.errors.push({
                identifier,
                error: error.message
            });

            console.error(
                `[ERROR] ${identifier}: ${error.message}`
            );
        }
    }

    // Detectar criaturas solicitadas que no estén en el manifiesto.
    for (const identifier of REQUIRED) {
        if (!foundRequired.has(identifier)) {
            report.missingFromManifest.push(identifier);
        }
    }

    ensureDirectory(OUTPUT_ROOT);

    const reportFile = path.join(
        OUTPUT_ROOT,
        "clone-report.json"
    );

    writeJson(reportFile, report);

    console.log("\n=== RESUMEN DE CLONACIÓN RUBY ===");
    console.log(`Criaturas solicitadas: ${report.requested}`);
    console.log(`Candidatos del manifiesto: ${report.totalCandidates}`);
    console.log(`Generados: ${report.generated}`);
    console.log(`Errores: ${report.failed}`);
    console.log(`Protegidos: ${report.protected.length}`);
    console.log(`Fuera de la lista: ${report.notRequired.length}`);
    console.log(`Ausentes del manifiesto: ${report.missingFromManifest.length}`);
    console.log(`Informe: ${reportFile}`);

    if (report.missingFromManifest.length > 0) {
        console.log("\nCRIATURAS NO ENCONTRADAS EN EL MANIFIESTO:");

        for (const identifier of report.missingFromManifest) {
            console.log(`- ${identifier}`);
        }
    }
}

main().catch(error => {
    console.error("[FATAL]", error.message);
    process.exitCode = 1;
});
