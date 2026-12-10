"use strict";

const path = require("node:path");
const fs = require("node:fs");

const { readJsonc } = require("./jsoncReader");
const {
    analyzeEntityDependencies
} = require("./entityDependencyAnalyzer");

function getVanillaEntityFile(identifier, behaviorRoot) {
    const match = identifier.match(/^minecraft:([a-z0-9_]+)$/);

    if (!match) {
        return null;
    }

    return path.join(behaviorRoot, `${match[1]}.json`);
}

function planEntityDependencies(rootFile, behaviorRoot) {
    const nodes = new Map();
    const edges = [];
    const queue = [];

    const rootDocument = readJsonc(rootFile);
    const rootIdentifier =
        rootDocument["minecraft:entity"].description.identifier;

    queue.push({
        identifier: rootIdentifier,
        file: rootFile,
        depth: 0
    });

    while (queue.length > 0) {
        const current = queue.shift();

        if (nodes.has(current.identifier)) {
            continue;
        }

        const document = readJsonc(current.file);
        const analysis = analyzeEntityDependencies(document);

        nodes.set(current.identifier, {
            identifier: current.identifier,
            file: current.file,
            depth: current.depth,
            transformations: analysis.transformations.length
        });

        for (const transformation of analysis.transformations) {
            const target = transformation.targetIdentifier;

            const edge = {
                from: current.identifier,
                to: target,
                event: transformation.targetEvent,
                path: transformation.path.join(".")
            };

            edges.push(edge);

            if (nodes.has(target)) {
                continue;
            }

            const targetFile = getVanillaEntityFile(
                target,
                behaviorRoot
            );

            if (!targetFile || !fs.existsSync(targetFile)) {
                continue;
            }

            queue.push({
                identifier: target,
                file: targetFile,
                depth: current.depth + 1
            });
        }
    }

    return {
        root: rootIdentifier,
        nodes: [...nodes.values()],
        edges,
        summary: {
            entitiesDiscovered: nodes.size,
            transformationsDiscovered: edges.length
        }
    };
}

module.exports = {
    planEntityDependencies
};
