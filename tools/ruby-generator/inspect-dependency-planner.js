"use strict";

const path = require("node:path");

const {
    planEntityDependencies
} = require("./engine/entityDependencyPlanner");

const behaviorRoot =
    "C:/Users/Crist/Downloads/bedrock-samples-v1.26.60.5-full/behavior_pack/entities";

const creatures = [
    "skeleton.json",
    "zombie.json",
    "husk.json"
];

for (const filename of creatures) {
    const result = planEntityDependencies(
        path.join(behaviorRoot, filename),
        behaviorRoot
    );

    console.log("\n===== " + filename + " =====");
    console.log("Entidades descubiertas:", result.summary.entitiesDiscovered);
    console.log("Transformaciones:", result.summary.transformationsDiscovered);

    console.log("\nENTIDADES:");
    for (const node of result.nodes) {
        console.log(" -", node.identifier);
    }

    console.log("\nRELACIONES:");
    for (const edge of result.edges) {
        console.log(
            " -",
            edge.from,
            "->",
            edge.to,
            edge.event ? `[${edge.event}]` : ""
        );
    }
}
