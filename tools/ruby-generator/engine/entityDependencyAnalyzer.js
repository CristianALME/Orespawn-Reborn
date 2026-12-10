"use strict";

// ==========================================
// ORESPAWN RUBY GENERATOR
// ENTITY DEPENDENCY ANALYZER
// ==========================================

function parseTarget(target) {
    if (typeof target !== "string") {
        return null;
    }

    const match = target.match(
        /^([a-z0-9_.-]+:[a-z0-9_./-]+)(?:<([^>]+)>)?$/i
    );

    if (!match) {
        return null;
    }

    return {
        raw: target,
        identifier: match[1],
        event: match[2] || null
    };
}

function analyzeEntityDependencies(document) {
    const entity = document?.["minecraft:entity"];

    if (!entity || typeof entity !== "object") {
        throw new Error(
            "El documento no contiene una definición minecraft:entity válida."
        );
    }

    const transformations = [];

    function scan(value, currentPath = []) {
        if (!value || typeof value !== "object") {
            return;
        }

        for (const [key, child] of Object.entries(value)) {
            const nextPath = [...currentPath, key];

            if (key === "minecraft:transformation") {
                if (child && typeof child === "object") {
                    const target = parseTarget(child.into);

                    if (target) {
                        transformations.push({
                            type: "transformation",
                            path: nextPath,
                            rawTarget: target.raw,
                            targetIdentifier: target.identifier,
                            targetEvent: target.event
                        });
                    }
                }
            }

            scan(child, nextPath);
        }
    }

    scan(entity);

    const uniqueTargets = [
        ...new Set(
            transformations.map(item => item.targetIdentifier)
        )
    ];

    return {
        transformations,
        dependencies: uniqueTargets,
        summary: {
            transformationsFound: transformations.length,
            uniqueDependencies: uniqueTargets.length
        }
    };
}

module.exports = {
    analyzeEntityDependencies,
    parseTarget
};
