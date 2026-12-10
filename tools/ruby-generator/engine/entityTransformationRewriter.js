"use strict";

const { parseTarget } = require("./entityDependencyAnalyzer");

function rewriteTransformationTargets(document, entityMap) {
    const output = structuredClone(document);
    const changes = [];

    function scan(value, currentPath = []) {
        if (!value || typeof value !== "object") return;

        for (const [key, child] of Object.entries(value)) {
            const nextPath = [...currentPath, key];

            if (
                key === "minecraft:transformation" &&
                child &&
                typeof child === "object" &&
                typeof child.into === "string"
            ) {
                const target = parseTarget(child.into);

                if (target && entityMap.has(target.identifier)) {
                    const rubyIdentifier = entityMap.get(target.identifier);

                    const newTarget = target.event
                        ? `${rubyIdentifier}<${target.event}>`
                        : rubyIdentifier;

                    if (newTarget !== child.into) {
                        changes.push({
                            path: [...nextPath, "into"],
                            from: child.into,
                            to: newTarget
                        });

                        child.into = newTarget;
                    }
                }
            }

            scan(child, nextPath);
        }
    }

    scan(output["minecraft:entity"]);

    return { document: output, changes };
}

module.exports = {
    rewriteTransformationTargets
};
