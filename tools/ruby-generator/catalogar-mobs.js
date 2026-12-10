
"use strict";

const fs = require("fs");
const path = require("path");
const { parse } = require("jsonc-parser");

// ============================================
// ORESPAWN REBORN - CATALOGADOR DE ENTIDADES
// ============================================

const project = "C:\\Users\\Crist\\Documents\\MinecraftProjects\\OrespawnReborn";
const samples = "C:\\Users\\Crist\\Downloads\\bedrock-samples-v1.26.60.5-full";

const bpRoot = path.join(samples, "behavior_pack", "entities");
const rpRoot = path.join(samples, "resource_pack", "entity");

const reportRoot = path.join(project, "tools", "ruby-generator", "reports");

const manifestPath = path.join(
    reportRoot,
    "ruby-candidate-manifest.json"
);

// Jefes que no tendrán versión Ruby.
// Wither es la única excepción.
const EXCLUDED_BOSSES = new Set([
    "minecraft:ender_dragon"
]);

// Componentes y referencias relacionadas con combate.
const ATTACK_PATTERN =
    /(attack|shoot|projectile|explode|charge|ram|roar|stomp|leap|ranged|melee|thrown)/i;

const PROJECTILE_PATTERN =
    /(projectile|ammunition|arrow|shoot|thrown)/i;

const EFFECT_PATTERN =
    /(effect|potion|damage|fire|poison|wither|slowness|weakness|knockback|impact)/i;

const VISUAL_KEYS = [
    "geometry",
    "textures",
    "animations",
    "animation_controllers",
    "render_controllers"
];

// ============================================
// UTILIDADES
// ============================================

function walk(dir) {
    if (!fs.existsSync(dir)) return [];

    let files = [];

    for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, item.name);

        if (item.isDirectory()) {
            files = files.concat(walk(full));
        } else if (item.isFile() && item.name.endsWith(".json")) {
            files.push(full);
        }
    }

    return files;
}

function readJsonc(file) {
    const source = fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "");
    const errors = [];

    const data = parse(source, errors, {
        allowTrailingComma: true,
        disallowComments: false
    });

    return { data, errors };
}

function relative(file) {
    return path.relative(samples, file).replace(/\\/g, "/");
}

function unique(values) {
    return [...new Set(values)];
}

function isObject(value) {
    return value !== null &&
        typeof value === "object" &&
        !Array.isArray(value);
}

// ============================================
// MANIFIESTO DE CANDIDATOS
// ============================================

function loadCandidateManifest() {
    if (!fs.existsSync(manifestPath)) {
        console.log(
            "AVISO: No se encontró ruby-candidate-manifest.json."
        );
        console.log(
            "Se catalogarán las entidades sin clasificación de candidatos."
        );

        return new Map();
    }

    const { data, errors } = readJsonc(manifestPath);

    if (errors.length) {
        throw new Error(
            "El manifiesto de candidatos contiene errores JSONC."
        );
    }

    const candidates = new Map();

    function inspect(value) {
        if (Array.isArray(value)) {
            for (const item of value) inspect(item);
            return;
        }

        if (!isObject(value)) return;

        if (
            typeof value.identifier === "string" &&
            typeof value.category === "string"
        ) {
            candidates.set(value.identifier, {
                category: value.category,
                parentIdentifier: value.parentIdentifier || null,
                reason: value.reason || null
            });
        }

        // Algunos manifiestos pueden organizar las entidades
        // usando el identificador como nombre de propiedad.
        for (const [key, child] of Object.entries(value)) {
            if (
                key.startsWith("minecraft:") &&
                isObject(child) &&
                typeof child.category === "string"
            ) {
                candidates.set(key, {
                    category: child.category,
                    parentIdentifier: child.parentIdentifier || null,
                    reason: child.reason || null
                });
            }

            inspect(child);
        }
    }

    inspect(data);

    return candidates;
}

// ============================================
// EXTRACCIÓN DE REFERENCIAS
// ============================================

function collectReferences(value, pattern, currentPath = "", output = []) {
    if (Array.isArray(value)) {
        value.forEach((item, index) => {
            collectReferences(
                item,
                pattern,
                `${currentPath}[${index}]`,
                output
            );
        });

        return output;
    }

    if (!isObject(value)) return output;

    for (const [key, child] of Object.entries(value)) {
        const nextPath = currentPath
            ? `${currentPath}.${key}`
            : key;

        if (
            pattern.test(key) &&
            typeof child === "string"
        ) {
            output.push({
                key,
                path: nextPath,
                value: child
            });
        }

        collectReferences(child, pattern, nextPath, output);
    }

    return output;
}

// ============================================
// ANÁLISIS DE COMBATE
// ============================================

function analyzeCombat(entity) {
    const components = entity.components || {};
    const groups = entity.component_groups || {};
    const events = entity.events || {};

    const attackComponents = [];
    const attackEvents = [];
    const projectileReferences = [];
    const effectReferences = [];

    function inspectComponentSet(componentSet, origin) {
        if (!isObject(componentSet)) return;

        for (const [componentId, configuration] of Object.entries(componentSet)) {
            if (ATTACK_PATTERN.test(componentId)) {
                attackComponents.push({
                    component: componentId,
                    origin,
                    configuration
                });
            }

            projectileReferences.push(
                ...collectReferences(
                    configuration,
                    PROJECTILE_PATTERN
                ).map(reference => ({
                    ...reference,
                    origin,
                    component: componentId
                }))
            );

            effectReferences.push(
                ...collectReferences(
                    configuration,
                    EFFECT_PATTERN
                ).map(reference => ({
                    ...reference,
                    origin,
                    component: componentId
                }))
            );
        }
    }

    // Componentes principales.
    inspectComponentSet(components, "components");

    // Componentes de grupos.
    for (const [groupName, group] of Object.entries(groups)) {
        inspectComponentSet(
            group?.["minecraft:entity"] || group,
            `component_groups.${groupName}`
        );
    }

    // Eventos que pueden activar ataques.
    for (const [eventName, event] of Object.entries(events)) {
        if (ATTACK_PATTERN.test(eventName)) {
            attackEvents.push({
                event: eventName,
                configuration: event
            });
        }

        const eventComponents = event?.["minecraft:entity"]?.components;
        const eventGroups = event?.["minecraft:entity"]?.component_groups;

        if (eventComponents) {
            inspectComponentSet(
                eventComponents,
                `events.${eventName}.components`
            );
        }

        if (eventGroups) {
            inspectComponentSet(
                eventGroups,
                `events.${eventName}.component_groups`
            );
        }
    }

    return {
        attackMethods: attackComponents.map(item => item.component),
        attackComponents,
        attackEvents,
        projectiles: unique(
            projectileReferences.map(item => item.value)
        ),
        projectileReferences,
        effects: unique(
            effectReferences.map(item => item.value)
        ),
        effectReferences,
        hasAttackComponents: attackComponents.length > 0,
        hasProjectileReferences: projectileReferences.length > 0,
        hasEffectReferences: effectReferences.length > 0
    };
}

// ============================================
// ANÁLISIS DE RECURSOS VISUALES
// ============================================

function analyzeVisuals(clientDescription) {
    if (!clientDescription) {
        return {
            geometry: [],
            textures: [],
            animations: [],
            animationControllers: [],
            renderControllers: []
        };
    }

    return {
        geometry: Object.keys(clientDescription.geometry || {}),
        textures: Object.keys(clientDescription.textures || {}),
        animations: Object.keys(clientDescription.animations || {}),
        animationControllers:
            clientDescription.animation_controllers || [],
        renderControllers:
            clientDescription.render_controllers || []
    };
}

// ============================================
// CLASIFICACIÓN RUBY
// ============================================

function classifyRubyEligibility(identifier, families, candidateInfo) {
    if (EXCLUDED_BOSSES.has(identifier)) {
        return {
            rubyEligible: false,
            eligibilityReason: "Jefe excluido: no tendrá versión Ruby."
        };
    }

    const isWither = identifier === "minecraft:wither";

    const isBoss =
        families.includes("boss") ||
        families.includes("enderdragon");

    if (isBoss && !isWither) {
        return {
            rubyEligible: false,
            eligibilityReason: "Jefe excluido: Wither es la única excepción."
        };
    }

    if (!candidateInfo) {
        return {
            rubyEligible: null,
            eligibilityReason: "No aparece en el manifiesto de candidatos."
        };
    }

    if (candidateInfo.category === "variant_implementation") {
        return {
            rubyEligible: false,
            eligibilityReason: "Implementación de subrama: no generar como rama principal."
        };
    }

    return {
        rubyEligible: true,
        eligibilityReason: isWither
            ? "Excepción autorizada: Wither."
            : "Candidato principal autorizado."
    };
}

// ============================================
// PROCESO PRINCIPAL
// ============================================

function main() {
    if (!fs.existsSync(bpRoot)) {
        throw new Error(
            "No existe la carpeta behavior_pack/entities: " + bpRoot
        );
    }

    const candidateManifest = loadCandidateManifest();

    const behaviorFiles = walk(bpRoot);
    const resourceFiles = walk(rpRoot);

    const clientEntities = new Map();
    const resourceErrors = [];

    // ----------------------------------------
    // Indexar entidades visuales.
    // ----------------------------------------

    for (const file of resourceFiles) {
        try {
            const result = readJsonc(file);

            const description =
                result.data?.["minecraft:client_entity"]?.description;

            const identifier = description?.identifier;

            if (identifier) {
                clientEntities.set(identifier, {
                    file: relative(file),
                    description
                });
            }

            if (result.errors.length) {
                resourceErrors.push({
                    file: relative(file),
                    errors: result.errors.length
                });
            }
        } catch (error) {
            resourceErrors.push({
                file: relative(file),
                errors: 1,
                message: error.message
            });
        }
    }

    // ----------------------------------------
    // Catalogar entidades BP.
    // ----------------------------------------

    const entities = [];
    const problems = [];

    for (const file of behaviorFiles) {
        try {
            const result = readJsonc(file);

            const entity = result.data?.["minecraft:entity"];
            const description = entity?.description;
            const identifier = description?.identifier;

            if (!identifier) {
                problems.push({
                    file: relative(file),
                    reason: "No se encontró minecraft:entity.description.identifier"
                });

                continue;
            }

            const components = entity.components || {};

            const families =
                components["minecraft:type_family"]?.family || [];

            const client = clientEntities.get(identifier) || null;
            const candidateInfo =
                candidateManifest.get(identifier) || null;

            const combat = analyzeCombat(entity);
            const visuals = analyzeVisuals(client?.description);

            const eligibility = classifyRubyEligibility(
                identifier,
                families,
                candidateInfo
            );

            const category = candidateInfo?.category || "unclassified";

            const branchType =
                category === "variant_implementation"
                    ? "subbranch"
                    : candidateInfo
                        ? "main"
                        : "unclassified";

            entities.push({
                identifier,

                rubyIdentifier: `orespawn:ruby_${identifier
                    .replace(/^minecraft:/, "")
                    .replace(/[^a-zA-Z0-9_]/g, "_")}`,

                source: relative(file),

                clientEntity: client?.file || null,

                families,

                category,
                branchType,

                parentIdentifier:
                    candidateInfo?.parentIdentifier || null,

                ...eligibility,

                componentCount: Object.keys(components).length,
                components: Object.keys(components),

                hasEvents: !!entity.events,
                eventCount: Object.keys(entity.events || {}).length,

                hasComponentGroups: !!entity.component_groups,
                componentGroupCount:
                    Object.keys(entity.component_groups || {}).length,

                combat,
                visuals,

                parseErrors: result.errors.length
            });

            if (result.errors.length) {
                problems.push({
                    file: relative(file),
                    reason: "JSONC contiene errores de análisis",
                    count: result.errors.length
                });
            }
        } catch (error) {
            problems.push({
                file: relative(file),
                reason: error.message
            });
        }
    }

    entities.sort((a, b) =>
        a.identifier.localeCompare(b.identifier)
    );

    // ----------------------------------------
    // Estadísticas.
    // ----------------------------------------

    const eligible = entities.filter(
        entity => entity.rubyEligible === true
    );

    const excluded = entities.filter(
        entity => entity.rubyEligible === false
    );

    const withAttacks = entities.filter(
        entity => entity.combat.hasAttackComponents
    );

    const withProjectiles = entities.filter(
        entity => entity.combat.hasProjectileReferences
    );

    const withEffects = entities.filter(
        entity => entity.combat.hasEffectReferences
    );

    const catalog = {
        generatedAt: new Date().toISOString(),
        samplesPath: samples,

        totals: {
            behaviorFiles: behaviorFiles.length,
            resourceFiles: resourceFiles.length,
            entitiesFound: entities.length,

            entitiesWithClientEntity:
                entities.filter(e => e.clientEntity).length,

            entitiesWithoutClientEntity:
                entities.filter(e => !e.clientEntity).length,

            rubyEligible: eligible.length,
            rubyExcluded: excluded.length,

            mainBranches:
                entities.filter(e => e.branchType === "main").length,

            subbranches:
                entities.filter(e => e.branchType === "subbranch").length,

            withAttackComponents: withAttacks.length,
            withProjectileReferences: withProjectiles.length,
            withEffectReferences: withEffects.length,

            problems: problems.length,
            resourceProblems: resourceErrors.length
        },

        entities,
        problems,
        resourceProblems: resourceErrors
    };

    // ----------------------------------------
    // Guardar informes.
    // ----------------------------------------

    fs.mkdirSync(reportRoot, { recursive: true });

    const jsonPath = path.join(
        reportRoot,
        "entity-catalog.json"
    );

    const reportPath = path.join(
        reportRoot,
        "entity-catalog-summary.txt"
    );

    fs.writeFileSync(
        jsonPath,
        JSON.stringify(catalog, null, 2),
        "utf8"
    );

    const summary = [
        "ORESPAWN REBORN - CATÁLOGO DE ENTIDADES",
        "========================================",
        "",
        `Entidades encontradas: ${entities.length}`,
        `Archivos BP examinados: ${behaviorFiles.length}`,
        `Archivos RP examinados: ${resourceFiles.length}`,
        `Con entidad visual asociada: ${catalog.totals.entitiesWithClientEntity}`,
        `Sin entidad visual asociada: ${catalog.totals.entitiesWithoutClientEntity}`,
        "",
        "CLASIFICACIÓN RUBY",
        "------------------",
        `Candidatos Ruby: ${eligible.length}`,
        `Excluidos: ${excluded.length}`,
        `Ramas principales: ${catalog.totals.mainBranches}`,
        `Subramas: ${catalog.totals.subbranches}`,
        "",
        "COMBATE",
        "-------",
        `Entidades con componentes de ataque: ${withAttacks.length}`,
        `Entidades con referencias a proyectiles: ${withProjectiles.length}`,
        `Entidades con referencias a efectos: ${withEffects.length}`,
        "",
        "ENTIDADES CANDIDATAS",
        "--------------------",
        ...eligible.map(e =>
            `${e.identifier} -> ${e.rubyIdentifier} | ${e.combat.attackMethods.join(", ") || "sin ataque detectado"}`
        ),
        "",
        "ENTIDADES EXCLUIDAS",
        "-------------------",
        ...excluded.map(e =>
            `${e.identifier} | ${e.eligibilityReason}`
        ),
        "",
        "DETALLE DE COMBATE",
        "------------------",
        ...entities.map(e => [
            e.identifier,
            `Ataques: ${e.combat.attackMethods.join(", ") || "ninguno detectado"}`,
            `Proyectiles: ${e.combat.projectiles.join(", ") || "ninguno detectado"}`,
            `Efectos: ${e.combat.effects.join(", ") || "ninguno detectado"}`
        ].join(" | ")),
        "",
        "PROBLEMAS BP",
        "------------",
        ...problems.map(p => `${p.file}: ${p.reason}`),
        "",
        "PROBLEMAS RP",
        "------------",
        ...resourceErrors.map(p => `${p.file}: ${p.message || p.errors}`),
        "",
        "FIN DEL INFORME"
    ].join("\n");

    fs.writeFileSync(reportPath, summary, "utf8");

    console.log(summary);

    console.log("\nArchivos creados:");
    console.log(jsonPath);
    console.log(reportPath);
}

main();
