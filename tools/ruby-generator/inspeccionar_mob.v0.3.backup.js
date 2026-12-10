
/**
 * ORESPAWN REBORN
 * RUBY MOB INSPECTOR v0.3
 *
 * Auditoria de entidades BP/RP y comparacion con referencias.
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

const ROOT = path.resolve(__dirname, "../..");
const BP = path.join(ROOT, "Orespawn_BP");
const RP = path.join(ROOT, "Orespawn_RP");
const ART = path.join(ROOT, "Art_Source");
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
    } catch {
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
// Elimina BOM, comentarios y comas finales.
// No pretende soportar JSON5 completo.
// ======================================================

function cleanJsonc(source) {
    // Eliminar BOM UTF-8 convertido a caracter Unicode.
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

    // Eliminar comas finales antes de } o ]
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
    let source = safeRead(file);

    if (source === null) {
        return {
            ok: false,
            error: "No se pudo leer el archivo."
        };
    }

    // Segunda protección para el BOM.
    source = source.replace(/^\uFEFF/, "");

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
// BUSQUEDA RECURSIVA DE ARCHIVOS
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
                // Ignorar dependencias y carpetas de control.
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

    return { files, entries, errors };
}

// ======================================================
// IDENTIFICADORES DE ENTIDADES
// ======================================================

function getEntityId(data) {
    return data?.["minecraft:entity"]?.description?.identifier
        || data?.["minecraft:client_entity"]?.description?.identifier
        || data?.description?.identifier
        || null;
}

function findEntity(inventory, identifier) {
    return inventory.entries.find(
        entry => getEntityId(entry.data) === identifier
    ) || null;
}

function findReference(identifier, inventory) {
    return findEntity(inventory, identifier);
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

// Solo extrae referencias reales.
// Las expresiones Molang no se consideran controladores.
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

            // Geometrias con claves directas en el root.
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
                `Textura no encontrada: ${alias} -> ${texture}`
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
    } else {
        if (!registries.animations.has(target)) {
            problems.push(
                `Animación no encontrada: ${target} (alias ${animation.alias})`
            );
        }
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

    const basename = path.basename(normalized);

    return inventory.files.find(file =>
        path.basename(file, path.extname(file)) === basename
    ) || null;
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
    const bpEntry = findEntity(inventories.bp, target.id);

    if (!bpEntry) {
        return {
            target,
            error: `No se encontró la entidad BP: ${target.id}`
        };
    }

    const rpEntry = findEntity(inventories.rp, target.id);

    const reference = target.referenceId
        ? findReference(target.referenceId, inventories.art)
        : null;

    const comparison = reference
        ? compareEntitySections(reference.data, bpEntry.data)
        : null;

    const clientValidation = validateClient(
        rpEntry,
        inventories.rp,
        registries
    );

    return {
        target,
        bpFile: bpEntry.file,
        rpFile: rpEntry?.file || null,
        referenceFile: reference?.file || null,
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
// INFORME MARKDOWN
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
            output += `  - Referencia: \`${shorten(diff.oldValue)}\`\n`;
        }

        if (diff.newValue !== undefined) {
            output += `  - Actual: \`${shorten(diff.newValue)}\`\n`;
        }
    }

    if (data.truncated) {
        output += `\nSe muestran solo ${MAX_DIFFS} diferencias.\n`;
    }

    return output + "\n";
}

function formatTarget(result) {
    if (result.error) {
        return `## ${result.target.id}\n\nERROR: ${result.error}\n\n`;
    }

    let output = `## ${result.target.label || result.target.id}\n\n`;
    output += `- Identificador: \`${result.target.id}\`\n`;
    output += `- BP: \`${relative(result.bpFile)}\`\n`;
    output += `- RP: ${result.rpFile ? `\`${relative(result.rpFile)}\`` : "No encontrado"}\n`;
    output += `- Referencia: ${result.referenceFile ? `\`${relative(result.referenceFile)}\`` : "No encontrada"}\n`;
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
        output += "### Comparación estructural con referencia\n\n";

        for (const [section, differences] of Object.entries(
            result.comparison
        )) {
            output += formatDiffs(section, differences);
        }
    } else {
        output += "### Comparación estructural\n\n";
        output += "No existe una entidad de referencia disponible en Art_Source. No se puede afirmar que la comparación sea equivalente a una comparación vanilla.\n\n";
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
    console.log(" ORESPAWN REBORN - INSPECTOR v0.3");
    console.log("======================================");

    

    if (!exists(BP) || !exists(RP)) {
        console.error("ERROR: No se encontraron Orespawn_BP y/o Orespawn_RP.");
        console.error(`Ruta del proyecto detectada: ${ROOT}`);
        process.exitCode = 1;
        return;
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

    console.log("\nCargando todos los archivos del proyecto...");

    // Buscar recursivamente en BP, RP y Art_Source.
    const inventories = {
        bp: loadInventory(BP),
        rp: loadInventory(RP),
        art: loadInventory(ART)
    };

    // Los registros se construyen desde todo el RP.
    const registries = {
        geometries: collectDefinitions(
            inventories.rp,
            "geometries"
        ),
        animations: collectDefinitions(
            inventories.rp,
            "animations"
        ),
        animation_controllers: collectDefinitions(
            inventories.rp,
            "animation_controllers"
        ),
        render_controllers: collectDefinitions(
            inventories.rp,
            "render_controllers"
        )
    };

    console.log(`Archivos BP: ${inventories.bp.files.length}`);
    console.log(`Archivos RP: ${inventories.rp.files.length}`);
    console.log(`Archivos Art_Source: ${inventories.art.files.length}`);

    const results = targets.map(target =>
        inspectTarget(target, inventories, registries)
    );

    let report = "# Orespawn Reborn - Ruby Mob Inspection v0.3\n\n";
    report += `Fecha: ${new Date().toISOString()}\n\n`;

    report += "## Resumen\n\n";
    report += `- Entidades inspeccionadas: ${results.length}\n`;
    report += `- Archivos BP inspeccionados: ${inventories.bp.files.length}\n`;
    report += `- Archivos RP inspeccionados: ${inventories.rp.files.length}\n`;
    report += `- Errores de análisis BP: ${inventories.bp.errors.length}\n`;
    report += `- Errores de análisis RP: ${inventories.rp.errors.length}\n`;
    report += `- Errores de análisis Art_Source: ${inventories.art.errors.length}\n`;

    const problemCount = results.reduce(
        (sum, result) =>
            sum + (result.clientValidation?.problems.length || 0),
        0
    );

    report += `- Referencias problemáticas: ${problemCount}\n\n`;
    report += "## Entidades\n\n";

    for (const result of results) {
        report += formatTarget(result);
    }

    report += "## Errores de análisis\n\n";

    const allErrors = [
        ...inventories.bp.errors,
        ...inventories.rp.errors,
        ...inventories.art.errors
    ];

    if (allErrors.length === 0) {
        report += "No se detectaron errores de análisis.\n";
    } else {
        for (const error of allErrors) {
            report += `- \`${error.file}\`: ${error.error}\n`;
        }
    }

    report += "\n## Alcance y limitaciones\n\n";
    report += "- El inspector no modifica archivos del addon.\n";
    report += "- La búsqueda de JSON es recursiva en BP, RP y Art_Source.\n";
    report += "- El parser elimina BOM, admite comentarios y comas finales, pero no garantiza compatibilidad completa con JSON5.\n";
    report += "- Las comparaciones estructurales dependen de encontrar una referencia con el identificador indicado en Art_Source.\n";
    report += "- Las referencias Molang no se consideran render controllers.\n";
    report += "- La validación de referencias se limita a las declaraciones de la entidad cliente y a los registros de recursos detectados.\n";
    report += "- Una diferencia con la referencia no implica automáticamente un error: puede ser una modificación intencionada.\n";

    fs.mkdirSync(REPORT_DIR, { recursive: true });

    const timestamp = new Date()
        .toISOString()
        .replace(/[:.]/g, "-");

    const reportPath = path.join(
        REPORT_DIR,
        `ruby-inspection-v0.3-${timestamp}.md`
    );

    // wx impide sobrescribir un informe existente.
    fs.writeFileSync(reportPath, report, {
        encoding: "utf8",
        flag: "wx"
    });

    console.log("\n======================================");
    console.log(" RESULTADO DE LA INSPECCION");
    console.log("======================================");

    for (const result of results) {
        if (result.error) {
            console.log(`ERROR: ${result.error}`);
            continue;
        }

        console.log(`\n${result.target.label || result.target.id}`);
        console.log(`Componentes: ${result.componentCount}`);
        console.log(`Grupos: ${result.groupCount}`);
        console.log(`Eventos: ${result.eventCount}`);
        console.log(
            `Referencias problemáticas: ${result.clientValidation.problems.length}`
        );
    }

    console.log("\nErrores de análisis:");
    console.log(allErrors.length);

    console.log("\nInforme creado:");
    console.log(reportPath);

    console.log("\nNo se modificaron entidades ni recursos del addon.");
}

main();
