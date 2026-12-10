
/**
 * ORESPAWN REBORN
 * RUBY MOB INSPECTOR v0.4
 *
 * Auditoria BP/RP y comparacion con referencias vanilla oficiales.
 * Solo lectura: no modifica archivos del addon.
 *
 * Uso:
 * node tools/ruby-generator/inspeccionar_mob.js
 * node tools/ruby-generator/inspeccionar_mob.js --all
 * node tools/ruby-generator/inspeccionar_mob.js orespawn:ruby_zombie
 * node tools/ruby-generator/inspeccionar_mob.js orespawn:ruby_creeper
 */

"use strict";

const fs = require("fs");
const path = require("path");

// ======================================================
// CONFIGURACION
// ======================================================

const SOURCES = require("./config/sources.js");

const ROOT = SOURCES.project.root;
const BP = SOURCES.project.behaviorPack;
const RP = SOURCES.project.resourcePack;
const ART = SOURCES.project.artSource;

const VANILLA_ROOT = SOURCES.vanilla.root;
const VANILLA_BP = path.join(
    VANILLA_ROOT,
    SOURCES.vanilla.behaviorPack
);
const VANILLA_RP = path.join(
    VANILLA_ROOT,
    SOURCES.vanilla.resourcePack
);

const REPORT_DIR = path.join(__dirname, "reports");

const DEFAULT_TARGETS = [
    {
        id: "orespawn:ruby_zombie",
        referenceId: "minecraft:zombie",
        label: "Ruby Zombie"
    },
    {
        id: "orespawn:ruby_creeper",
        referenceId: "minecraft:creeper",
        label: "Ruby Creeper"
    }
];

const MAX_DIFFS = 40;
const MAX_VALUE_LENGTH = 350;

// ======================================================
// UTILIDADES
// ======================================================

function exists(file) {
    return fs.existsSync(file);
}

function relative(file) {
    return path.relative(ROOT, file).replace(/\\/g, "/");
}

function safeRead(file) {
    try {
        return fs.readFileSync(file, "utf8");
    } catch (error) {
        return null;
    }
}

function shorten(value) {
    let result;

    try {
        result = JSON.stringify(value);
    } catch {
        result = String(value);
    }

    if (result === undefined) result = String(value);

    return result.length > MAX_VALUE_LENGTH
        ? result.slice(0, MAX_VALUE_LENGTH) + "..."
        : result;
}

// ======================================================
// PARSER JSONC
// ======================================================

function cleanJsonc(source) {
    source = source.replace(/^\uFEFF/, "");

    let output = "";
    let inString = false;
    let escaped = false;

    for (let i = 0; i < source.length; i++) {
        const char = source[i];
        const next = source[i + 1];

        if (inString) {
            output += char;

            if (escaped) {
                escaped = false;
            } else if (char === "\\") {
                escaped = true;
            } else if (char === '"') {
                inString = false;
            }

            continue;
        }

        if (char === '"') {
            inString = true;
            output += char;
            continue;
        }

        if (char === "/" && next === "/") {
            while (i < source.length && source[i] !== "\n") {
                i++;
            }

            output += "\n";
            continue;
        }

        if (char === "/" && next === "*") {
            i += 2;

            while (
                i < source.length - 1 &&
                !(source[i] === "*" && source[i + 1] === "/")
            ) {
                if (source[i] === "\n") output += "\n";
                i++;
            }

            i++;
            continue;
        }

        output += char;
    }

    let cleaned = "";
    inString = false;
    escaped = false;

    for (let i = 0; i < output.length; i++) {
        const char = output[i];

        if (inString) {
            cleaned += char;

            if (escaped) {
                escaped = false;
            } else if (char === "\\") {
                escaped = true;
            } else if (char === '"') {
                inString = false;
            }

            continue;
        }

        if (char === '"') {
            inString = true;
            cleaned += char;
            continue;
        }

        if (char === ",") {
            let nextIndex = i + 1;

            while (
                nextIndex < output.length &&
                /\s/.test(output[nextIndex])
            ) {
                nextIndex++;
            }

            if (
                output[nextIndex] === "}" ||
                output[nextIndex] === "]"
            ) {
                continue;
            }
        }

        cleaned += char;
    }

    return cleaned;
}

function parseJsonc(file) {
    const source = safeRead(file);

    if (source === null) {
        return {
            ok: false,
            error: "No se pudo leer el archivo."
        };
    }

    try {
        return {
            ok: true,
            data: JSON.parse(cleanJsonc(source))
        };
    } catch (error) {
        return {
            ok: false,
            error: error.message
        };
    }
}

// ======================================================
// INVENTARIOS
// ======================================================

function walkJsonFiles(directory) {
    if (!exists(directory)) return [];

    const result = [];

    function walk(current) {
        let entries;

        try {
            entries = fs.readdirSync(current, {
                withFileTypes: true
            });
        } catch {
            return;
        }

        for (const entry of entries) {
            const fullPath = path.join(current, entry.name);

            if (entry.isDirectory()) {
                if (
                    entry.name === "node_modules" ||
                    entry.name === ".git"
                ) {
                    continue;
                }

                walk(fullPath);
            } else if (
                entry.isFile() &&
                /\.jsonc?$/i.test(entry.name)
            ) {
                result.push(fullPath);
            }
        }
    }

    walk(directory);
    return result;
}

function loadInventory(directory) {
    const files = walkJsonFiles(directory);
    const entries = [];
    const errors = [];

    for (const file of files) {
        const parsed = parseJsonc(file);

        if (!parsed.ok) {
            errors.push({
                file: relative(file),
                error: parsed.error
            });
            continue;
        }

        entries.push({
            file,
            data: parsed.data
        });
    }

    return {
        directory,
        files,
        entries,
        errors
    };
}

// ======================================================
// IDENTIFICADORES Y DUPLICADOS
// ======================================================

function getEntityId(data) {
    return data?.["minecraft:entity"]?.description?.identifier
        || data?.["minecraft:client_entity"]?.description?.identifier
        || data?.description?.identifier
        || null;
}

function findEntities(inventory, identifier) {
    return inventory.entries.filter(
        entry => getEntityId(entry.data) === identifier
    );
}

function findUniqueEntity(inventory, identifier) {
    const matches = findEntities(inventory, identifier);

    return {
        entry: matches.length === 1 ? matches[0] : null,
        matches,
        duplicate: matches.length > 1,
        missing: matches.length === 0
    };
}

function findReference(identifier, inventory) {
    return findUniqueEntity(inventory, identifier);
}

// ======================================================
// COMPARACION ESTRUCTURAL
// ======================================================

function flattenObject(value, prefix = "", result = {}) {
    if (
        value !== null &&
        typeof value === "object" &&
        !Array.isArray(value)
    ) {
        const keys = Object.keys(value).sort();

        if (keys.length === 0) {
            result[prefix || "(raiz)"] = {};
        }

        for (const key of keys) {
            const nextPath = prefix
                ? `${prefix}.${key}`
                : key;

            flattenObject(value[key], nextPath, result);
        }

        return result;
    }

    result[prefix || "(raiz)"] = value;
    return result;
}

function compareStructures(reference, current) {
    const oldFlat = flattenObject(reference || {});
    const newFlat = flattenObject(current || {});

    const paths = new Set([
        ...Object.keys(oldFlat),
        ...Object.keys(newFlat)
    ]);

    const differences = [];

    for (const key of [...paths].sort()) {
        const oldExists = Object.prototype.hasOwnProperty.call(
            oldFlat,
            key
        );

        const newExists = Object.prototype.hasOwnProperty.call(
            newFlat,
            key
        );

        if (!oldExists) {
            differences.push({
                type: "AÑADIDO",
                path: key,
                oldValue: undefined,
                newValue: newFlat[key]
            });
            continue;
        }

        if (!newExists) {
            differences.push({
                type: "ELIMINADO",
                path: key,
                oldValue: oldFlat[key],
                newValue: undefined
            });
            continue;
        }

        if (
            JSON.stringify(oldFlat[key]) !==
            JSON.stringify(newFlat[key])
        ) {
            differences.push({
                type: "MODIFICADO",
                path: key,
                oldValue: oldFlat[key],
                newValue: newFlat[key]
            });
        }
    }

    return {
        total: differences.length,
        differences: differences.slice(0, MAX_DIFFS),
        truncated: differences.length > MAX_DIFFS
    };
}

function getEntitySection(data, section) {
    const entity = data?.["minecraft:entity"] || data;
    return entity?.[section] || {};
}

function compareEntitySections(reference, current) {
    const sections = [
        "components",
        "component_groups",
        "events"
    ];

    const result = {};

    for (const section of sections) {
        result[section] = compareStructures(
            getEntitySection(reference, section),
            getEntitySection(current, section)
        );
    }

    return result;
}

// ======================================================
// REFERENCIAS RP
// ======================================================

function getClientDescription(data) {
    return data?.["minecraft:client_entity"]?.description
        || data?.description
        || {};
}

function extractGeometryRefs(description) {
    const geometries = description.geometry
        || description.geometries
        || {};

    return Object.values(geometries)
        .filter(value => typeof value === "string");
}

function extractTextureRefs(description) {
    return Object.values(description.textures || {})
        .filter(value => typeof value === "string");
}

function extractAnimationAliases(description) {
    const result = [];

    for (const [alias, target] of Object.entries(
        description.animations || {}
    )) {
        if (typeof target === "string") {
            result.push({
                alias,
                target
            });
        }
    }

    return result;
}

function extractRenderControllerRefs(description) {
    const result = new Set();

    function inspect(value) {
        if (typeof value === "string") {
            if (value.startsWith("controller.render.")) {
                result.add(value);
            }

            return;
        }

        if (Array.isArray(value)) {
            for (const item of value) inspect(item);
            return;
        }

        if (value && typeof value === "object") {
            for (const [key, nested] of Object.entries(value)) {
                if (key.startsWith("controller.render.")) {
                    result.add(key);
                } else {
                    inspect(nested);
                }
            }
        }
    }

    inspect(description.render_controllers);

    return [...result];
}

function extractScriptAnimationAliases(description) {
    const result = new Set();
    const animate = description.scripts?.animate;

    function inspect(value) {
        if (typeof value === "string") {
            result.add(value);
            return;
        }

        if (Array.isArray(value)) {
            for (const item of value) inspect(item);
            return;
        }

        if (value && typeof value === "object") {
            for (const key of Object.keys(value)) {
                result.add(key);
            }
        }
    }

    inspect(animate);

    return [...result];
}

// ======================================================
// REGISTROS DE RECURSOS RP
// ======================================================

function collectDefinitions(inventory, section) {
    const definitions = new Map();

    for (const entry of inventory.entries) {
        const data = entry.data;

        if (section === "geometries") {
            const models = data["minecraft:geometry"];

            if (Array.isArray(models)) {
                for (const model of models) {
                    if (model?.description?.identifier) {
                        definitions.set(
                            model.description.identifier,
                            entry.file
                        );
                    }
                }
            }

            if (
                data["minecraft:geometry"]?.description?.identifier
            ) {
                definitions.set(
                    data["minecraft:geometry"].description.identifier,
                    entry.file
                );
            }

            for (const key of Object.keys(data)) {
                if (key.startsWith("geometry.")) {
                    definitions.set(key, entry.file);
                }
            }
        }

        if (section === "animations") {
            for (const key of Object.keys(data.animations || {})) {
                definitions.set(key, entry.file);
            }
        }

        if (section === "animation_controllers") {
            for (const key of Object.keys(
                data.animation_controllers || {}
            )) {
                definitions.set(key, entry.file);
            }
        }

        if (section === "render_controllers") {
            for (const key of Object.keys(
                data.render_controllers || {}
            )) {
                definitions.set(key, entry.file);
            }
        }
    }

    return definitions;
}

// ======================================================
// VALIDACION RP
// ======================================================

function resolveTexture(texture, inventory) {
    if (typeof texture !== "string") return null;

    const normalized = texture
        .replace(/\\/g, "/")
        .replace(/^\/+/, "");

    const candidates = [
        path.join(RP, normalized + ".png"),
        path.join(RP, normalized),
        path.join(RP, "textures", normalized + ".png"),
        path.join(RP, "textures", normalized)
    ];

    for (const candidate of candidates) {
        if (exists(candidate)) return candidate;
    }

    // No se acepta coincidencia por basename:
    // puede señalar una textura distinta con el mismo nombre.
    return null;
}

function validateClient(clientEntry, rpInventory, registries) {
    if (!clientEntry) {
        return {
            problems: ["No se encontró entidad cliente RP."],
            details: null
        };
    }

    const description = getClientDescription(clientEntry.data);
    const problems = [];

    const geometries = extractGeometryRefs(description);
    const textures = extractTextureRefs(description);
    const animations = extractAnimationAliases(description);
    const renderControllers = extractRenderControllerRefs(description);
    const scriptAliases = extractScriptAnimationAliases(description);

    for (const geometry of geometries) {
        if (!registries.geometries.has(geometry)) {
            problems.push(`Geometría no encontrada: ${geometry}`);
        }
    }

    for (const [alias, texture] of Object.entries(
        description.textures || {}
    )) {
        const file = resolveTexture(texture, rpInventory);

        if (!file) {
            problems.push(
                `Textura no encontrada por ruta exacta: ${alias} -> ${texture}`
            );
        }
    }

    for (const animation of animations) {
        const target = animation.target;

        if (target.startsWith("controller.animation.")) {
            if (!registries.animation_controllers.has(target)) {
                problems.push(
                    `Controlador de animación no encontrado: ${target} (alias ${animation.alias})`
                );
            }
        } else if (!registries.animations.has(target)) {
            problems.push(
                `Animación no encontrada: ${target} (alias ${animation.alias})`
            );
        }
    }

    for (const alias of scriptAliases) {
        if (
            !Object.prototype.hasOwnProperty.call(
                description.animations || {},
                alias
            )
        ) {
            problems.push(
                `Alias de script.animate no declarado: ${alias}`
            );
        }
    }

    for (const controller of renderControllers) {
        if (!registries.render_controllers.has(controller)) {
            problems.push(
                `Render controller no encontrado: ${controller}`
            );
        }
    }

    return {
        problems,
        details: {
            geometries,
            textures,
            animations,
            scriptAliases,
            renderControllers
        }
    };
}

// ======================================================
// FAMILIAS E IA
// ======================================================

function extractFamilies(data) {
    const components = getEntitySection(data, "components");
    const families = components["minecraft:type_family"]?.family || [];

    const groups = getEntitySection(data, "component_groups");
    const groupFamilies = {};

    for (const [groupName, group] of Object.entries(groups)) {
        const family = group["minecraft:type_family"]?.family;

        if (family) {
            groupFamilies[groupName] = family;
        }
    }

    return {
        base: families,
        groups: groupFamilies
    };
}

function extractBehaviors(data) {
    const components = getEntitySection(data, "components");
    const behaviors = {};

    for (const [key, value] of Object.entries(components)) {
        if (key.startsWith("minecraft:behavior.")) {
            behaviors[key] = value;
        }
    }

    return behaviors;
}

// ======================================================
// INSPECCION DE UNA ENTIDAD
// ======================================================

function inspectTarget(target, inventories, registries) {
    const bpResult = findUniqueEntity(inventories.bp, target.id);

    if (bpResult.missing) {
        return {
            target,
            error: `No se encontró la entidad BP: ${target.id}`
        };
    }

    if (bpResult.duplicate) {
        return {
            target,
            error: `Identificador BP duplicado: ${target.id}`,
            duplicateFiles: bpResult.matches.map(entry => entry.file)
        };
    }

    const bpEntry = bpResult.entry;

    const rpResult = findUniqueEntity(inventories.rp, target.id);

    const referenceResult = target.referenceId
        ? findReference(target.referenceId, inventories.vanillaBp)
        : { entry: null, matches: [], missing: true, duplicate: false };

    if (referenceResult.duplicate) {
        return {
            target,
            error: `Identificador vanilla duplicado: ${target.referenceId}`,
            duplicateFiles: referenceResult.matches.map(entry => entry.file)
        };
    }

    const reference = referenceResult.entry;

    const comparison = reference
        ? compareEntitySections(reference.data, bpEntry.data)
        : null;

    const clientValidation = validateClient(
        rpResult.entry,
        inventories.rp,
        registries
    );

    return {
        target,
        bpFile: bpEntry.file,
        rpFile: rpResult.entry?.file || null,
        rpDuplicates: rpResult.duplicate
            ? rpResult.matches.map(entry => entry.file)
            : [],
        referenceFile: reference?.file || null,
        referenceMissing: referenceResult.missing,
        componentCount: Object.keys(
            getEntitySection(bpEntry.data, "components")
        ).length,
        groupCount: Object.keys(
            getEntitySection(bpEntry.data, "component_groups")
        ).length,
        eventCount: Object.keys(
            getEntitySection(bpEntry.data, "events")
        ).length,
        families: extractFamilies(bpEntry.data),
        behaviors: extractBehaviors(bpEntry.data),
        comparison,
        clientValidation
    };
}

// ======================================================
// INFORME
// ======================================================

function formatDiffs(section, data) {
    let output = `### ${section}\n\n`;
    output += `Diferencias: ${data.total}\n\n`;

    if (data.total === 0) {
        return output + "Sin diferencias.\n\n";
    }

    for (const diff of data.differences) {
        output += `- **${diff.type}** \`${diff.path}\`\n`;

        if (diff.oldValue !== undefined) {
            output += `  - Referencia vanilla: \`${shorten(diff.oldValue)}\`\n`;
        }

        if (diff.newValue !== undefined) {
            output += `  - Ruby actual: \`${shorten(diff.newValue)}\`\n`;
        }
    }

    if (data.truncated) {
        output += `\nSe muestran solo ${MAX_DIFFS} diferencias.\n`;
    }

    return output + "\n";
}

function formatTarget(result) {
    if (result.error) {
        let output = `## ${result.target.id}\n\nERROR: ${result.error}\n\n`;

        if (result.duplicateFiles) {
            output += "Archivos implicados:\n";

            for (const file of result.duplicateFiles) {
                output += `- \`${relative(file)}\`\n`;
            }
        }

        return output + "\n";
    }

    let output = `## ${result.target.label || result.target.id}\n\n`;

    output += `- Identificador: \`${result.target.id}\`\n`;
    output += `- BP: \`${relative(result.bpFile)}\`\n`;
    output += `- RP: ${result.rpFile ? `\`${relative(result.rpFile)}\`` : "No encontrado"}\n`;
    output += `- Referencia vanilla BP: ${result.referenceFile ? `\`${relative(result.referenceFile)}\`` : "No encontrada"}\n`;

    if (result.rpDuplicates.length > 0) {
        output += "- ADVERTENCIA: hay varias entidades cliente RP con este identificador.\n";
    }

    output += `- Componentes: ${result.componentCount}\n`;
    output += `- Grupos: ${result.groupCount}\n`;
    output += `- Eventos: ${result.eventCount}\n\n`;

    output += "### Familias\n\n";
    output += `- Base: ${JSON.stringify(result.families.base)}\n`;
    output += `- Grupos: \`${JSON.stringify(result.families.groups)}\`\n\n`;

    output += "### IA de la entidad\n\n";

    const behaviors = Object.keys(result.behaviors);

    if (behaviors.length === 0) {
        output += "No se encontraron comportamientos minecraft:behavior.\n\n";
    } else {
        for (const behavior of behaviors) {
            output += `- \`${behavior}\`\n`;
        }

        output += "\n";
    }

    if (result.comparison) {
        output += "### Comparación estructural con vanilla oficial\n\n";

        for (const [section, differences] of Object.entries(
            result.comparison
        )) {
            output += formatDiffs(section, differences);
        }
    } else {
        output += "### Comparación estructural\n\n";
        output += "No se encontró una referencia vanilla única. No se ha realizado la comparación.\n\n";
    }

    output += "### Validación RP\n\n";

    const validation = result.clientValidation;

    if (!validation.details) {
        output += "No hay datos de entidad cliente para validar.\n\n";
    } else {
        output += `- Geometrías: ${validation.details.geometries.length}\n`;
        output += `- Texturas: ${validation.details.textures.length}\n`;
        output += `- Animaciones declaradas: ${validation.details.animations.length}\n`;
        output += `- Alias en scripts.animate: ${validation.details.scriptAliases.length}\n`;
        output += `- Render controllers: ${validation.details.renderControllers.length}\n\n`;
    }

    output += `Problemas encontrados: ${validation.problems.length}\n\n`;

    if (validation.problems.length === 0) {
        output += "Sin referencias problemáticas detectadas.\n\n";
    } else {
        for (const problem of validation.problems) {
            output += `- ⚠️ ${problem}\n`;
        }

        output += "\n";
    }

    return output;
}

// ======================================================
// EJECUCION
// ======================================================

function main() {
    console.log("======================================");
    console.log(" ORESPAWN REBORN - INSPECTOR v0.4");
    console.log("======================================");

    const requiredDirectories = [
        BP,
        RP,
        VANILLA_BP,
        VANILLA_RP
    ];

    for (const directory of requiredDirectories) {
        if (!exists(directory)) {
            console.error(`ERROR: No existe el directorio: ${directory}`);
            process.exitCode = 1;
            return;
        }
    }

    const args = process.argv.slice(2);
    let targets;

    if (args.length === 0 || args.includes("--all")) {
        targets = DEFAULT_TARGETS;
    } else {
        const identifier = args.find(arg => !arg.startsWith("--"));

        if (!identifier || !identifier.includes(":")) {
            console.error("Uso: node inspeccionar_mob.js namespace:entity");
            process.exitCode = 1;
            return;
        }

        targets = [{
            id: identifier,
            label: identifier,
            referenceId: null
        }];
    }

    console.log("\nCargando inventarios...");

    const inventories = {
        bp: loadInventory(BP),
        rp: loadInventory(RP),
        art: loadInventory(ART),
        vanillaBp: loadInventory(VANILLA_BP),
        vanillaRp: loadInventory(VANILLA_RP)
    };

    const registries = {
        geometries: collectDefinitions(inventories.rp, "geometries"),
        animations: collectDefinitions(inventories.rp, "animations"),
        animation_controllers: collectDefinitions(
            inventories.rp,
            "animation_controllers"
        ),
        render_controllers: collectDefinitions(
            inventories.rp,
            "render_controllers"
        )
    };

    console.log(`Archivos BP Orespawn: ${inventories.bp.files.length}`);
    console.log(`Archivos RP Orespawn: ${inventories.rp.files.length}`);
    console.log(`Archivos Art_Source: ${inventories.art.files.length}`);
    console.log(`Archivos BP vanilla: ${inventories.vanillaBp.files.length}`);
    console.log(`Archivos RP vanilla: ${inventories.vanillaRp.files.length}`);

    const results = targets.map(target =>
        inspectTarget(target, inventories, registries)
    );

    let report = "# Orespawn Reborn - Ruby Mob Inspection v0.4\n\n";
    report += `Fecha: ${new Date().toISOString()}\n\n`;
    report += `Versión Samples: ${SOURCES.vanilla.version}\n\n`;

    report += "## Fuentes\n\n";
    report += `- Orespawn BP: \`${BP}\`\n`;
    report += `- Orespawn RP: \`${RP}\`\n`;
    report += `- Art_Source: \`${ART}\`\n`;
    report += `- Vanilla BP: \`${VANILLA_BP}\`\n`;
    report += `- Vanilla RP: \`${VANILLA_RP}\`\n\n`;

    report += "## Resumen\n\n";
    report += `- Entidades inspeccionadas: ${results.length}\n`;
    report += `- Archivos BP Orespawn: ${inventories.bp.files.length}\n`;
    report += `- Archivos RP Orespawn: ${inventories.rp.files.length}\n`;
    report += `- Archivos BP vanilla: ${inventories.vanillaBp.files.length}\n`;
    report += `- Archivos RP vanilla: ${inventories.vanillaRp.files.length}\n`;
    report += `- Errores de análisis BP Orespawn: ${inventories.bp.errors.length}\n`;
    report += `- Errores de análisis RP Orespawn: ${inventories.rp.errors.length}\n`;
    report += `- Errores de análisis vanilla BP: ${inventories.vanillaBp.errors.length}\n`;
    report += `- Errores de análisis vanilla RP: ${inventories.vanillaRp.errors.length}\n`;

    const problemCount = results.reduce(
        (sum, result) =>
            sum + (result.clientValidation?.problems.length || 0),
        0
    );

    report += `- Referencias problemáticas RP: ${problemCount}\n\n`;
    report += "## Entidades\n\n";

    for (const result of results) {
        report += formatTarget(result);
    }

    report += "## Errores de análisis\n\n";

    const allErrors = [
        ...inventories.bp.errors,
        ...inventories.rp.errors,
        ...inventories.art.errors,
        ...inventories.vanillaBp.errors,
        ...inventories.vanillaRp.errors
    ];

    if (allErrors.length === 0) {
        report += "No se detectaron errores de análisis.\n";
    } else {
        for (const error of allErrors) {
            report += `- \`${error.file}\`: ${error.error}\n`;
        }
    }

    report += "\n## Alcance y limitaciones\n\n";
    report += "- El inspector no modifica archivos del addon ni archivos vanilla.\n";
    report += "- Las referencias BP se buscan en los Samples vanilla configurados.\n";
    report += "- Los identificadores duplicados en BP o en la referencia vanilla impiden una comparación ambigua.\n";
    report += "- La comparación estructural no clasifica todavía las diferencias como permitidas o regresiones.\n";
    report += "- La validación RP sigue limitada a las referencias declaradas directamente por la entidad cliente.\n";
    report += "- Las texturas se validan por ruta exacta; no se acepta coincidencia aproximada por nombre.\n";
    report += "- Art_Source se inventaría por separado y no se utiliza como sustituto de la fuente vanilla oficial.\n";

    fs.mkdirSync(REPORT_DIR, { recursive: true });

    const timestamp = new Date()
        .toISOString()
        .replace(/[:.]/g, "-");

    const reportPath = path.join(
        REPORT_DIR,
        `ruby-inspection-v0.4-${timestamp}.md`
    );

    fs.writeFileSync(reportPath, report, {
        encoding: "utf8",
        flag: "wx"
    });

    console.log("\n======================================");
    console.log(" RESULTADO DE LA INSPECCION");
    console.log("======================================");

    for (const result of results) {
        if (result.error) {
            console.log(`\nERROR: ${result.error}`);

            if (result.duplicateFiles) {
                for (const file of result.duplicateFiles) {
                    console.log(`  - ${file}`);
                }
            }

            continue;
        }

        console.log(`\n${result.target.label || result.target.id}`);
        console.log(`Componentes: ${result.componentCount}`);
        console.log(`Grupos: ${result.groupCount}`);
        console.log(`Eventos: ${result.eventCount}`);
        console.log(
            `Referencia vanilla: ${
                result.referenceFile ? "ENCONTRADA" : "NO ENCONTRADA"
            }`
        );
        console.log(
            `Referencias problemáticas RP: ${result.clientValidation.problems.length}`
        );

        if (result.rpDuplicates.length > 0) {
            console.log("ADVERTENCIA: entidad cliente RP duplicada.");
        }
    }

    console.log("\nErrores de análisis:");
    console.log(allErrors.length);

    console.log("\nInforme creado:");
    console.log(reportPath);

    console.log("\nNo se modificaron entidades ni recursos.");
}

main();
