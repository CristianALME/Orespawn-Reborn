
"use strict";

const fs = require("node:fs");
const path = require("node:path");

const SOURCES = require("./config/sources");

const { buildEntity } = require("./engine/entityBuilder");
const { applyPatches } = require("./engine/patchEngine");
const { applyRubyCombatRules } = require("./engine/rubyCombatRules");
const { resolveClientEntity } = require("./engine/resourceResolver");
const { buildResourcePack } = require("./engine/resourcePackBuilder");

const { validateEntity } = require("./validators/entityValidator");
const { validateResourcePack } = require("./validators/resourcePackValidator");

const PROFILES_DIRECTORY = path.resolve(__dirname, "profiles");
const DEFAULT_PROFILE = "ruby_creeper";

// ==========================================
// UTILIDADES
// ==========================================

function writeJson(filePath, document) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });

    fs.writeFileSync(
        filePath,
        JSON.stringify(document, null, 2) + "\n",
        "utf8"
    );
}

function loadProfile(profileId = DEFAULT_PROFILE) {
    if (
        typeof profileId !== "string" ||
        !/^[a-z0-9][a-z0-9_-]*$/.test(profileId)
    ) {
        throw new Error(
            `Identificador de perfil inválido: "${profileId}". ` +
            "Usa únicamente letras minúsculas, números, guiones y guiones bajos."
        );
    }

    const profileFile = path.resolve(
        PROFILES_DIRECTORY,
        `${profileId}.js`
    );

    if (path.dirname(profileFile) !== PROFILES_DIRECTORY) {
        throw new Error("La ruta del perfil no es válida.");
    }

    if (!fs.existsSync(profileFile)) {
        throw new Error(
            `No existe el perfil "${profileId}".\n` +
            `Archivo esperado: ${profileFile}`
        );
    }

    const profile = require(profileFile);

    if (!profile || typeof profile !== "object") {
        throw new Error(
            `El perfil "${profileId}" no exporta un objeto válido.`
        );
    }

    if (profile.id !== profileId) {
        throw new Error(
            `El ID interno del perfil (${profile.id}) ` +
            `no coincide con el nombre del archivo (${profileId}).`
        );
    }

    return profile;
}

function showHelp() {
    console.log(`
===== ORESPAWN RUBY GENERATOR =====

Uso:
  node tools/ruby-generator/generate.js <perfil>

Ejemplos:
  node tools/ruby-generator/generate.js ruby_creeper
  node tools/ruby-generator/generate.js ruby_zombie

Opciones:
  --help       Muestra esta ayuda.

Si no se indica un perfil, se utiliza:
  ${DEFAULT_PROFILE}
`);
}

// ==========================================
// GENERADOR PRINCIPAL
// ==========================================

function generate(profile, options = {}) {
    if (!profile || typeof profile !== "object") {
        throw new Error("Se necesita un perfil válido.");
    }

    if (
        typeof profile.id !== "string" ||
        !/^[a-z0-9][a-z0-9_-]*$/.test(profile.id)
    ) {
        throw new Error("El perfil tiene un ID inválido.");
    }

    console.log("\n===== ORESPAWN RUBY GENERATOR =====");
    console.log("Perfil:", profile.name || profile.id);

    if (!profile.source?.behaviorEntity || !profile.source?.clientEntity) {
        throw new Error(
            "El perfil necesita source.behaviorEntity y source.clientEntity."
        );
    }

    if (!profile.identifier || typeof profile.identifier !== "string") {
        throw new Error("El perfil necesita un identifier válido.");
    }

    const outputRoot = path.join(
        __dirname,
        "output",
        profile.id
    );

    // ==========================================
    // 1. GENERAR BEHAVIOR PACK
    // ==========================================

    console.log("\n[1/4] Generando Behavior Pack...");

    const behaviorSource = path.join(
        SOURCES.vanilla.root,
        SOURCES.vanilla.behaviorPack,
        "entities",
        profile.source.behaviorEntity
    );

    if (!fs.existsSync(behaviorSource)) {
        throw new Error(
            `No se encuentra la entidad BP vanilla: ${behaviorSource}`
        );
    }

    // 1.1 Clonar la entidad vanilla y cambiar su identificador.

    const base = buildEntity({
        sourceFile: behaviorSource,
        identifier: profile.identifier,
        profile
    });

    // 1.2 Aplicar las modificaciones específicas del perfil.

    const patched = applyPatches(
        base.document,
        profile.patches || []
    );

    // 1.3 Aplicar las reglas compartidas de combate Ruby.
    // Se ejecutan después de los parches para que las reglas globales
    // tengan prioridad sobre los filtros heredados de la entidad vanilla.
    //
    // La función respeta los componentes que el perfil haya eliminado.
    // Por ejemplo, no añade hurt_by_target si no existe.

    const behaviorDocument = options.behaviorDocument || patched.document;
    const combat = applyRubyCombatRules(behaviorDocument);

    // 1.4 Validar el Behavior Pack final.

    const behaviorValidation = validateEntity(
        combat.document,
        profile.identifier
    );

    if (!behaviorValidation.valid) {
        throw new Error(
            "Falló la validación BP:\n- " +
            behaviorValidation.errors.join("\n- ")
        );
    }

    const behaviorOutputDirectory = path.join(
        outputRoot,
        "behavior_pack",
        "entities"
    );

    const behaviorOutput = path.join(
        behaviorOutputDirectory,
        `${profile.id}.json`
    );

    // Escribimos el documento final, después de aplicar todas las reglas.

    writeJson(behaviorOutput, combat.document);

    console.log("Behavior Pack: CORRECTO");
    console.log("Reglas de combate aplicadas:", combat.changes.length);

    // ==========================================
    // 2. RESOLVER DEPENDENCIAS DEL RESOURCE PACK
    // ==========================================

    console.log("\n[2/4] Resolviendo recursos visuales...");

    const resourceRoot = path.join(
        SOURCES.vanilla.root,
        SOURCES.vanilla.resourcePack
    );

    const clientEntityFile = path.join(
        resourceRoot,
        "entity",
        profile.source.clientEntity
    );

    if (!fs.existsSync(clientEntityFile)) {
        throw new Error(
            `No se encuentra la entidad RP vanilla: ${clientEntityFile}`
        );
    }

    const resolved = resolveClientEntity({
        resourceRoot,
        clientEntityFile
    });

    console.log("Dependencias:", resolved.dependencies.length);
    console.log("Sin resolver:", resolved.unresolved.length);
    console.log(
        "Recursos procesados:",
        resolved.traversal.visitedResources
    );

    if (resolved.unresolved.length > 0) {
        throw new Error(
            "Hay dependencias visuales sin resolver:\n" +
            JSON.stringify(resolved.unresolved, null, 2)
        );
    }

    // ==========================================
    // 3. GENERAR RESOURCE PACK
    // ==========================================

    console.log("\n[3/4] Generando Resource Pack...");

    const resourceOutputDirectory = path.join(
        outputRoot,
        "resource_pack"
    );

    const resourceResult = buildResourcePack({
        resourceRoot,
        clientEntityFile,
        dependencies: resolved.dependencies,
        identifier: profile.identifier,
        outputDirectory: resourceOutputDirectory,
        textureDirectory: `textures/entity/ruby/${profile.id.replace(/^ruby_/, "")}`
    });

    const resourceValidation = validateResourcePack({
        resourceRoot: resourceOutputDirectory,
        entityFile: resourceResult.entityOutput,
        expectedIdentifier: profile.identifier
    });

    if (!resourceValidation.valid) {
        throw new Error(
            "Falló la validación RP:\n" +
            JSON.stringify(resourceValidation.errors, null, 2)
        );
    }

    console.log("Resource Pack: CORRECTO");

    // ==========================================
    // 4. INFORME GENERAL
    // ==========================================

    console.log("\n[4/4] Generando informe general...");

    const report = {
        generator: "Orespawn Ruby Generator",
        version: "0.3.0",
        profile: profile.name,
        profileId: profile.id,
        identifier: profile.identifier,

        source: {
            behaviorEntity: behaviorSource,
            clientEntity: clientEntityFile
        },

        behaviorPack: {
            valid: behaviorValidation.valid,
            output: behaviorOutput,
            errors: behaviorValidation.errors,

            changes: [
                ...base.changes,
                ...patched.changes,
                ...(options.additionalChanges || []),
                ...combat.changes
            ],

            combatRules: {
                applied: true,
                componentsModified: combat.changes.length
            }
        },

        resourcePack: {
            valid: resourceValidation.valid,
            output: resourceResult.entityOutput,
            copiedFiles: resourceResult.report.copiedFiles.length,
            textures: resourceResult.report.summary.copiedTextures,
            dependencies: resolved.dependencies.length,
            traversal: resolved.traversal,
            unresolved: resolved.unresolved,
            errors: resourceValidation.errors
        },

        complete: behaviorValidation.valid && resourceValidation.valid
    };

    const reportPath = path.join(
        outputRoot,
        "reports",
        "complete-generation-report.json"
    );

    writeJson(reportPath, report);

    console.log("\n===== GENERACIÓN COMPLETADA =====");
    console.log("Perfil:", report.profile);
    console.log("Identificador:", report.identifier);

    console.log(
        "Behavior Pack:",
        report.behaviorPack.valid ? "CORRECTO" : "ERROR"
    );

    console.log(
        "Resource Pack:",
        report.resourcePack.valid ? "CORRECTO" : "ERROR"
    );

    console.log("Reglas de combate:", report.behaviorPack.combatRules.componentsModified);
    console.log("Dependencias:", report.resourcePack.dependencies);
    console.log("Texturas Ruby:", report.resourcePack.textures);
    console.log("Informe general:", reportPath);

    return report;
}

// ==========================================
// EJECUCIÓN DESDE CONSOLA
// ==========================================

if (require.main === module) {
    try {
        const requestedProfile = process.argv[2];

        if (requestedProfile === "--help" || requestedProfile === "-h") {
            showHelp();
        } else {
            const profile = loadProfile(
                requestedProfile || DEFAULT_PROFILE
            );

            const result = generate(profile);

            if (!result.complete) {
                process.exitCode = 1;
            }
        }
    } catch (error) {
        console.error("\nERROR DE GENERACIÓN:");
        console.error(error.stack || error.message);
        process.exitCode = 1;
    }
}

module.exports = {
    generate,
    loadProfile
};

