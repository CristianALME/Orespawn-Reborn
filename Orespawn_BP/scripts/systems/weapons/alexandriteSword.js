import { world, system, EquipmentSlot } from "@minecraft/server";
import { getEntityRelation } from "../entityRelations.js";
import {
    hasEnoughSwordMana,
    spendSwordMana
} from "./manaCosts.js";

// Alejandrita = camaleon (idea elegida por Cristian
// 2026-12-18):
// Pasiva (gratis, espada en mano) v2, pedido por
//   Cristian 2026-12-18: al agacharte salen PARTICULAS
//   camaleon visibles (orbes verdes y rojos, los dos
//   colores de la alejandrita) para que TU veas que
//   esta activa, y los enemigos NO te pueden ver:
//   invisibilidad vanilla + ceguera renovada a todo
//   hostil en 40 bloques (sin particulas en ellos) +
//   intento de borrar su objetivo si eras tu. No se
//   depende solo de la invisibilidad. Al levantarte o
//   guardar la espada todo se quita solo en ~1 s.
// Activa Salto Camaleon (40 de mana tier 4,
//   enfriamiento 15 s): clic derecho te teletransporta
//   al lugar que estas apuntando, hasta 150 bloques.
//   Busca suelo seguro (aire en pies y cabeza, bloque
//   firme debajo, nada de lava/fuego/cactus). Si no hay
//   destino seguro o el terreno no esta cargado, no
//   cobra mana ni pone enfriamiento.
const ALEX = {
    maxDistance: 150,
    cooldown: 300 // 15 s
};
const cooldowns = new Map();

function holdingAlex(player) {
    try {
        const item = player.getComponent("minecraft:equippable")
            ?.getEquipment(EquipmentSlot.Mainhand);
        return item?.typeId === "orespawn:alexandrite_sword";
    } catch { return false; }
}

function particles(dimension, loc, n = 18) {
    for (let i = 0; i < n; i++) {
        try {
            dimension.spawnParticle("minecraft:basic_portal_particle", {
                x: loc.x + (Math.random() - 0.5) * 0.9,
                y: loc.y + Math.random() * 1.9,
                z: loc.z + (Math.random() - 0.5) * 0.9
            });
        } catch {}
    }
}

// =============================================
// PASIVA: CAMALEON AGACHADO
// =============================================
function isEnemy(e) {
    if (!e?.isValid) return false;
    const r = getEntityRelation(e);
    if (r === "hostile" || r === "boss") return true;
    try {
        const f = e.getComponent("minecraft:type_family")?.getTypeFamilies() ?? [];
        if (f.includes("orespawn_ruby_ally") || f.includes("ruby_mobs")) return false;
        return f.includes("orespawn_enemy") || f.includes("monster");
    } catch { return false; }
}

let particleFlip = false;
function chameleonParticles(player) {
    // Orbes verdes y rojos alternando alrededor del
    // cuerpo: visibles para el jugador, senal clara de
    // que el camaleon esta activo aunque el cuerpo sea
    // invisible.
    particleFlip = !particleFlip;
    const loc = player.location;
    for (let i = 0; i < 6; i++) {
        const angle = (i / 6) * Math.PI * 2 + (particleFlip ? 0.5 : 0);
        try {
            player.dimension.spawnParticle(
                (i % 2 === 0) === particleFlip
                    ? "orespawn:orbe_verde"
                    : "orespawn:orbe_rojo",
                {
                    x: loc.x + Math.cos(angle) * 0.45,
                    y: loc.y + 0.25 + (i % 3) * 0.45,
                    z: loc.z + Math.sin(angle) * 0.45
                }
            );
        } catch {}
    }
}

function blindEnemies(player) {
    // Los enemigos no te pueden ver: ceguera corta
    // renovada a todo hostil en 40 bloques. Sin
    // particulas en ellos para no ensuciar la escena.
    // Si alguno ya te tenia de objetivo, se intenta
    // borrar (en versiones donde target es de solo
    // lectura el intento falla en silencio y manda
    // la ceguera + invisibilidad).
    let entities = [];
    try { entities = player.dimension.getEntities(); } catch { return; }
    const loc = player.location;
    for (const e of entities) {
        try {
            if (!isEnemy(e)) continue;
            const dx = e.location.x - loc.x;
            const dy = e.location.y - loc.y;
            const dz = e.location.z - loc.z;
            if (dx * dx + dy * dy + dz * dz > 40 * 40) continue;
            try {
                if (e.target?.id === player.id) e.target = undefined;
            } catch {}
            e.addEffect("blindness", 30, {
                amplifier: 0,
                showParticles: false
            });
        } catch {}
    }
}

function tickPassive() {
    for (const player of world.getPlayers()) {
        try {
            if (!holdingAlex(player) || player.isSneaking !== true) continue;
            // Duracion corta renovada: al dejar de
            // agacharte desaparece sola enseguida y no
            // pisa una pocion de invisibilidad larga.
            const current = player.getEffect("invisibility");
            if (!current || current.duration <= 20) {
                player.addEffect("invisibility", 20, {
                    amplifier: 0,
                    showParticles: false
                });
            }
            chameleonParticles(player);
            blindEnemies(player);
        } catch {
            // Jugador saliendo: siguiente pasada.
        }
    }
}

// =============================================
// ACTIVA: TELEPORT A DONDE APUNTAS (MAX 150)
// =============================================
const AIR = new Set([
    "minecraft:air",
    "minecraft:cave_air",
    "minecraft:void_air"
]);
const DANGEROUS = new Set([
    "minecraft:lava",
    "minecraft:flowing_lava",
    "minecraft:fire",
    "minecraft:soul_fire",
    "minecraft:cactus",
    "minecraft:magma",
    "minecraft:campfire",
    "minecraft:soul_campfire",
    "minecraft:sweet_berry_bush",
    "minecraft:wither_rose",
    "minecraft:powder_snow",
    "minecraft:water",
    "minecraft:flowing_water"
]);

function blockAt(dimension, x, y, z) {
    try {
        return dimension.getBlock({ x, y, z });
    } catch {
        return undefined; // chunk no cargado
    }
}

// Vegetacion y bloques atravesables: puedes aparecer
// dentro de hierba alta o flores sin problema, pero
// NO cuentan como suelo firme debajo de los pies.
const PASSABLE = new Set([
    ...AIR,
    "minecraft:short_grass",
    "minecraft:tall_grass",
    "minecraft:fern",
    "minecraft:large_fern",
    "minecraft:dead_bush",
    "minecraft:snow_layer",
    "minecraft:vine",
    "minecraft:glow_lichen",
    "minecraft:hanging_roots",
    "minecraft:seagrass",
    "minecraft:tall_seagrass",
    "minecraft:kelp",
    "minecraft:kelp_plant",
    "minecraft:torch",
    "minecraft:soul_torch",
    "minecraft:redstone_torch",
    "minecraft:lever",
    "minecraft:tripwire",
    "minecraft:rail",
    "minecraft:golden_rail",
    "minecraft:detector_rail",
    "minecraft:activator_rail"
]);
const PASSABLE_SUFFIXES = [
    "_flower", "_tulip", "_orchid", "_daisy", "_poppy",
    "_sapling", "_mushroom", "_fungus", "_roots",
    "_sprouts", "_carpet", "_pressure_plate", "_button",
    "_sign", "_banner", "_candle"
];
function isPassable(typeId) {
    if (PASSABLE.has(typeId)) return true;
    if (DANGEROUS.has(typeId)) return false;
    return PASSABLE_SUFFIXES.some((s) => typeId.endsWith(s));
}

function isSafeFeet(dimension, x, y, z) {
    const feet = blockAt(dimension, x, y, z);
    const head = blockAt(dimension, x, y + 1, z);
    const support = blockAt(dimension, x, y - 1, z);
    if (!feet || !head || !support) return false;
    if (!isPassable(feet.typeId) || !isPassable(head.typeId)) return false;
    // El apoyo debe ser firme: ni aire/vegetacion ni
    // peligroso (lava, cactus, agua...).
    if (isPassable(support.typeId) || DANGEROUS.has(support.typeId)) return false;
    return true;
}

// Busca el primer suelo seguro cerca del punto
// apuntado: primero a su altura, luego subiendo y
// bajando unos bloques (paredes, tejados, laderas).
function findSafeDestination(dimension, point) {
    const bx = Math.floor(point.x);
    const bz = Math.floor(point.z);
    const by = Math.floor(point.y);
    const offsets = [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6, -8, -10, -12, -16, -20];
    // Primero la columna apuntada; si no hay suelo,
    // las 8 columnas vecinas (bordes y laderas).
    const columns = [
        [0, 0], [1, 0], [-1, 0], [0, 1], [0, -1],
        [1, 1], [1, -1], [-1, 1], [-1, -1]
    ];
    for (const [dx, dz] of columns) {
        for (const dy of offsets) {
            if (isSafeFeet(dimension, bx + dx, by + dy, bz + dz)) {
                return { x: bx + dx + 0.5, y: by + dy, z: bz + dz + 0.5 };
            }
        }
    }
    return undefined;
}

const FACE_NORMALS = {
    up: { x: 0, y: 1, z: 0 },
    down: { x: 0, y: -1, z: 0 },
    north: { x: 0, y: 0, z: -1 },
    south: { x: 0, y: 0, z: 1 },
    west: { x: -1, y: 0, z: 0 },
    east: { x: 1, y: 0, z: 0 }
};

function handleUse(event) {
    const player = event.source;
    if (player?.typeId !== "minecraft:player") return;

    const now = system.currentTick;
    const readyAt = cooldowns.get(player.id) ?? 0;
    if (now < readyAt) {
        player.sendMessage(
            `§dSalto Camaleon estara listo en ${Math.ceil((readyAt - now) / 20)} segundos.`
        );
        return;
    }
    if (!hasEnoughSwordMana(player, "orespawn:alexandrite_sword", "Salto Camaleon")) return;

    let hit;
    try {
        hit = player.getBlockFromViewDirection({
            maxDistance: ALEX.maxDistance,
            includeLiquidBlocks: false,
            includePassableBlocks: false
        });
    } catch {
        hit = undefined;
    }

    if (!hit?.block || !hit.faceLocation) {
        player.sendMessage(
            "§dApunta a un bloque a menos de 150 bloques para saltar ahi."
        );
        return;
    }

    // Punto justo fuera de la cara apuntada: si apuntas
    // al suelo caes encima; si apuntas a una pared,
    // apareces delante de ella (y se busca suelo).
    const normal = FACE_NORMALS[String(hit.face).toLowerCase()] ?? { x: 0, y: 1, z: 0 };
    // OJO v3: faceLocation es RELATIVO a la esquina
    // del bloque (valores 0..1), no absoluto. La v1/v2
    // lo usaba como absoluto y buscaba suelo seguro
    // cerca del origen del mundo (0,0,0), por eso
    // siempre decia "no hay suelo seguro" apuntando a
    // hierba cercana. Hay que sumarle la posicion del
    // bloque golpeado.
    const blockLoc = hit.block.location;
    const point = {
        x: blockLoc.x + hit.faceLocation.x + normal.x * 0.7,
        y: blockLoc.y + hit.faceLocation.y + normal.y * 0.7,
        z: blockLoc.z + hit.faceLocation.z + normal.z * 0.7
    };

    const destination = findSafeDestination(player.dimension, point);
    if (!destination) {
        player.sendMessage(
            "§dNo hay suelo seguro ahi (o el terreno no esta cargado). No gastaste mana."
        );
        return;
    }

    const origin = { ...player.location };
    try {
        player.teleport(destination, {
            dimension: player.dimension,
            rotation: player.getRotation(),
            checkForBlocks: true,
            keepVelocity: false
        });
    } catch {
        player.sendMessage("§dEl salto fallo. No gastaste mana.");
        return;
    }

    // Cobrar solo tras saltar de verdad.
    spendSwordMana(player, "orespawn:alexandrite_sword");
    cooldowns.set(player.id, now + ALEX.cooldown);
    try { player.clearVelocity(); } catch {}
    try {
        player.addEffect("slow_falling", 60, {
            amplifier: 0,
            showParticles: false
        });
    } catch {}
    particles(player.dimension, origin);
    particles(player.dimension, destination);
    console.warn(
        `[Orespawn] Salto Camaleon: ${Math.round(hit.distance)} bloques, ` +
        `destino ${destination.x}, ${destination.y}, ${destination.z}.`
    );
}

let loopStarted = false;
function ensureLoop() {
    if (loopStarted) return;
    loopStarted = true;
    system.runInterval(tickPassive, 5);
}

export function registerAlexandriteSwordAbilities(registry) {
    registry.registerCustomComponent("orespawn:alexandrite_sword_abilities", {
        onUse: handleUse
    });
    ensureLoop();
    console.warn(
        "[Orespawn] Habilidades de Alejandrita v3 registradas: teleport corregido (faceLocation relativo): camaleon agachado con particulas verdes/rojas y enemigos ciegos en 40 bloques, " +
        "teleport a donde apuntas max 150 bloques, 40 de mana cada 15 s."
    );
}
