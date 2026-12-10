
"use strict";

const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const QUARANTINE = path.join(
    ROOT,
    "_ruby_cleanup_quarantine"
);

const targets = [
    "Orespawn_BP/entities/ruby_test.json",
    "Orespawn_BP/entities/ruby_zombie.json.backup",
    "Orespawn_BP/entities/ruby_zombie.json.backup_before_drowned_fix",
    "Orespawn_BP/entities/ruby_zombie.json.backup_before_hurt_fix",
    "Orespawn_BP/entities/ruby_zombie.json.backup_before_ruby_ai",
    "tools/ruby-generator/output/ruby_stray"
];

function moveToQuarantine(relativePath) {
    const source = path.join(ROOT, relativePath);

    if (!fs.existsSync(source)) {
        console.log(`[NO EXISTE] ${relativePath}`);
        return;
    }

    const destination = path.join(
        QUARANTINE,
        relativePath
    );

    fs.mkdirSync(path.dirname(destination), {
        recursive: true
    });

    fs.renameSync(source, destination);
    console.log(`[APARTADO] ${relativePath}`);
}

fs.mkdirSync(QUARANTINE, { recursive: true });

for (const target of targets) {
    moveToQuarantine(target);
}

console.log("\nLimpieza inicial terminada.");
console.log("Los archivos siguen recuperables en:");
console.log(QUARANTINE);
