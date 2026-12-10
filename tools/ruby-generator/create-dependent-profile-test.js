"use strict";

const path = require("node:path");

const SOURCES = require("./config/sources");

const {
    createRubyProfile,
    saveRubyProfile
} = require("./engine/rubyProfileFactory");

const behaviorRoot = path.join(
    SOURCES.vanilla.root,
    SOURCES.vanilla.behaviorPack,
    "entities"
);

const resourceRoot = path.join(
    SOURCES.vanilla.root,
    SOURCES.vanilla.resourcePack
);

const profile = createRubyProfile(
    "minecraft:stray",
    behaviorRoot,
    resourceRoot
);

console.log("\n===== PERFIL RUBY AUTOMÁTICO =====");
console.log(JSON.stringify(profile, null, 2));

const destination = saveRubyProfile(profile);

console.log("\nPERFIL CREADO:");
console.log(destination);
