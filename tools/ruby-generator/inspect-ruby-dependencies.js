"use strict";

const {
    planRubyDependencies
} = require("./engine/rubyDependencyPlanner");

const behaviorRoot =
    "C:/Users/Crist/Downloads/bedrock-samples-v1.26.60.5-full/behavior_pack/entities";

for (const profile of ["ruby_skeleton", "ruby_zombie"]) {
    const result = planRubyDependencies(profile, behaviorRoot);

    console.log("\n===== " + profile.toUpperCase() + " =====");
    console.log("Entidades analizadas:", result.summary.entitiesAnalyzed);
    console.log("Transformaciones activas:", result.summary.activeTransformations);

    console.log("\nRELACIONES:");
    for (const relationship of result.relationships) {
        console.log(
            relationship.from,
            "->",
            relationship.to,
            relationship.event || ""
        );
    }
}
