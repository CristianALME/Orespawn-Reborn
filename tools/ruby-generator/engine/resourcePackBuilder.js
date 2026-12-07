
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { readJsonc } = require("./jsoncReader");

/**
 * Escribe un documento JSON creando previamente sus directorios.
 */
function writeJson(filePath, document) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });

    fs.writeFileSync(
        filePath,
        JSON.stringify(document, null, 2) + "\n",
        "utf8"
    );
}

/**
 * Comprueba que una ruta resuelta permanece dentro de un directorio.
 * Evita copiar archivos fuera de las carpetas autorizadas.
 */
function assertInsideDirectory(root, target, description) {
    const relative = path.relative(root, target);

    if (
        relative === ".." ||
        relative.startsWith(`..${path.sep}`) ||
        path.isAbsolute(relative)
    ) {
        throw new Error(
            `Ruta fuera del directorio permitido (${description}): ${target}`
        );
    }
}

/**
 * Construye el Resource Pack de una criatura Ruby.
 *
 * Copia:
 * - Geometrías
 * - Animaciones
 * - Controladores de animación
 * - Render controllers
 * - Texturas independientes
 *
 * Genera una nueva entidad cliente con identificador Ruby.
 */
function buildResourcePack(options) {
    const {
        resourceRoot,
        clientEntityFile,
        dependencies,
        identifier,
        outputDirectory,
        textureDirectory
    } = options || {};

    if (
        !resourceRoot ||
        !clientEntityFile ||
        !Array.isArray(dependencies) ||
        !identifier ||
        !outputDirectory ||
        !textureDirectory
    ) {
        throw new Error(
            "Faltan parámetros obligatorios para construir el Resource Pack."
        );
    }

    if (!fs.existsSync(clientEntityFile)) {
        throw new Error(
            `No existe la entidad cliente de origen: ${clientEntityFile}`
        );
    }

    if (!fs.statSync(clientEntityFile).isFile()) {
        throw new Error(
            `La entidad cliente no es un archivo: ${clientEntityFile}`
        );
    }

    const identifierParts = identifier.split(":");

    if (
        identifierParts.length !== 2 ||
        !identifierParts[0] ||
        !identifierParts[1]
    ) {
        throw new Error(
            `Identificador inválido: ${identifier}`
        );
    }

    const entityName = identifierParts[1];

    const normalizedTextureDirectory = textureDirectory
        .replace(/\\/g, "/")
        .replace(/^\/+|\/+$/g, "");

    if (
        !normalizedTextureDirectory ||
        normalizedTextureDirectory
            .split("/")
            .some(part => part === ".." || part === ".")
    ) {
        throw new Error(
            `Directorio de texturas inválido: ${textureDirectory}`
        );
    }

    const sourceEntityDocument = readJsonc(clientEntityFile);
    const clientEntity = sourceEntityDocument["minecraft:client_entity"];

    if (!clientEntity || !clientEntity.description) {
        throw new Error(
            "La entidad cliente original no contiene minecraft:client_entity.description."
        );
    }

    // Trabajamos sobre una copia para no modificar el documento original.
    const outputDocument = structuredClone(sourceEntityDocument);
    const outputEntity = outputDocument["minecraft:client_entity"];
    const description = outputEntity.description;

    const originalIdentifier = description.identifier;
    description.identifier = identifier;

    const copiedFiles = [];
    const copiedSources = new Map();
    const copiedTextures = [];

    const textureReplacements = new Map();
    const textureDestinationNames = new Map();

    const outputRoot = path.resolve(outputDirectory);
    const sourceRoot = path.resolve(resourceRoot);

    /**
     * Copia un recurso conservando su ruta relativa original.
     */
    function copyResource(dependency) {
        const source = path.resolve(dependency.source);

        assertInsideDirectory(
            sourceRoot,
            source,
            "recurso de origen"
        );

        if (!fs.existsSync(source)) {
            throw new Error(
                `No existe una dependencia: ${source}`
            );
        }

        if (!fs.statSync(source).isFile()) {
            throw new Error(
                `La dependencia no es un archivo: ${source}`
            );
        }

        if (copiedSources.has(source)) {
            return copiedSources.get(source);
        }

        const relativePath = dependency.relativePath.replace(/\\/g, "/");

        if (
            !relativePath ||
            relativePath.startsWith("/") ||
            relativePath.split("/").some(part => part === "..")
        ) {
            throw new Error(
                `Ruta relativa de dependencia inválida: ${relativePath}`
            );
        }

        const destination = path.resolve(
            outputRoot,
            relativePath
        );

        assertInsideDirectory(
            outputRoot,
            destination,
            "destino de recurso"
        );

        fs.mkdirSync(path.dirname(destination), {
            recursive: true
        });

        fs.copyFileSync(source, destination);

        copiedSources.set(source, destination);

        copiedFiles.push({
            category: dependency.category,
            identifier: dependency.identifier,
            source,
            destination,
            relativePath
        });

        return destination;
    }

    // ==========================================
    // 1. COPIAR DEPENDENCIAS VISUALES
    // ==========================================

    for (const dependency of dependencies) {
        if (dependency.category === "texture") {
            continue;
        }

        copyResource(dependency);
    }

    // ==========================================
    // 2. COPIAR TEXTURAS RUBY
    // ==========================================

    const textureDependencies = dependencies.filter(
        dependency => dependency.category === "texture"
    );

    for (const dependency of textureDependencies) {
        const source = path.resolve(dependency.source);

        assertInsideDirectory(
            sourceRoot,
            source,
            "textura de origen"
        );

        if (!fs.existsSync(source)) {
            throw new Error(
                `No existe la textura original: ${source}`
            );
        }

        const extension = path.extname(source);
        const fileName = path.basename(source);

        const destinationRelativePath =
            `${normalizedTextureDirectory}/${fileName}`;

        const previousSource = textureDestinationNames.get(
            destinationRelativePath
        );

        if (previousSource && previousSource !== source) {
            throw new Error(
                `Dos texturas distintas intentan ocupar la misma ruta: ${destinationRelativePath}`
            );
        }

        textureDestinationNames.set(
            destinationRelativePath,
            source
        );

        const destination = path.resolve(
            outputRoot,
            destinationRelativePath
        );

        assertInsideDirectory(
            outputRoot,
            destination,
            "destino de textura Ruby"
        );

        fs.mkdirSync(path.dirname(destination), {
            recursive: true
        });

        if (!fs.existsSync(destination) ||
            !fs.readFileSync(source).equals(fs.readFileSync(destination))) {
            fs.copyFileSync(source, destination);
        }

        const rubyTexturePath = destinationRelativePath
            .slice(0, -extension.length);

        textureReplacements.set(
            dependency.identifier,
            rubyTexturePath
        );

        copiedTextures.push({
            identifier: dependency.identifier,
            source,
            destination,
            texturePath: rubyTexturePath
        });

        copiedFiles.push({
            category: "texture",
            identifier: dependency.identifier,
            source,
            destination,
            relativePath: destinationRelativePath
        });
    }

    // ==========================================
    // 3. ACTUALIZAR REFERENCIAS DE TEXTURAS
    // ==========================================

    for (const [alias, originalTexturePath] of Object.entries(
        description.textures || {}
    )) {
        const replacement = textureReplacements.get(
            originalTexturePath
        );

        if (!replacement) {
            throw new Error(
                `No se encontró una textura Ruby para el alias "${alias}": ${originalTexturePath}`
            );
        }

        description.textures[alias] = replacement;
    }

    // ==========================================
    // 4. GUARDAR ENTIDAD CLIENTE RUBY
    // ==========================================

    const entityOutput = path.join(
        outputRoot,
        "entity",
        `${entityName}.entity.json`
    );

    writeJson(entityOutput, outputDocument);

    copiedFiles.push({
        category: "client_entity",
        identifier,
        source: clientEntityFile,
        destination: entityOutput,
        relativePath: path.relative(
            outputRoot,
            entityOutput
        ).replace(/\\/g, "/")
    });

    // ==========================================
    // 5. INFORME DEL RESOURCE PACK
    // ==========================================

    const summary = {
        geometries: dependencies.filter(
            item => item.category === "geometry"
        ).length,

        animations: dependencies.filter(
            item => item.category === "animations"
        ).length,

        animationControllers: dependencies.filter(
            item => item.category === "animation_controllers"
        ).length,

        renderControllers: dependencies.filter(
            item => item.category === "render_controllers"
        ).length,

        copiedTextures: copiedTextures.length,

        copiedFiles: copiedFiles.length
    };

    const report = {
        identifier,
        originalIdentifier,
        entityOutput,
        summary,
        copiedFiles,
        textures: copiedTextures
    };

    const reportFile = path.join(
        outputRoot,
        "reports",
        "resource-pack-report.json"
    );

    writeJson(reportFile, report);

    return {
        entityOutput,
        report,
        reportFile
    };
}

module.exports = {
    buildResourcePack
};
