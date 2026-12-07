"use strict";

const path = require("path");

const PROJECT_ROOT = path.resolve(__dirname, "../../..");

const SOURCES = {
    project: {
        root: PROJECT_ROOT,
        behaviorPack: path.join(PROJECT_ROOT, "Orespawn_BP"),
        resourcePack: path.join(PROJECT_ROOT, "Orespawn_RP"),
        artSource: path.join(PROJECT_ROOT, "Art_Source")
    },

    vanilla: {
        root: "C:/Users/Crist/Downloads/bedrock-samples-v1.26.60.5-full",
        behaviorPack: "behavior_pack",
        resourcePack: "resource_pack",
        version: "1.26.60.5"
    }
};

module.exports = SOURCES;
