import { system, EntityDamageCause } from "@minecraft/server";
import { getEntityRelation } from "../entityRelations.js";
import { applyToxina } from "../toxina.js";
import { trySpendSwordMana } from "./manaCosts.js";

const FLUORITE = {
    passiveChance: 0.50,
    toxinDuration: 100,

    activeRadius: 5,
    activeDamage: 5,
    cloudDuration: 120,

    particleInterval: 5,
    cooldown: 400
};

const playerCooldowns = new Map();
const activeClouds = new Map();

let cloudIntervalId;

function isValidEnemy(entity) {
    if (!entity || !entity.isValid) return false;

    const relation = getEntityRelation(entity);

    return relation === "hostile" || relation === "boss";
}

// DAÑO INICIAL DE LA NUBE
function applyToxicDamage(attacker, target, amount) {
    if (!target?.isValid) return false;

    try {
        const options = {
            cause: EntityDamageCause.magic
        };

        if (attacker?.isValid) {
            options.damagingEntity = attacker;
        }

        return target.applyDamage(amount, options);
    } catch (error) {
        console.warn(`[Orespawn Fluorite] Error de daño: ${error}`);
        return false;
    }
}

// APLICAR TOXINA PERSONALIZADA
function applyFluoriteToxin(attacker, target) {
    if (!isValidEnemy(target)) return;

    applyToxina(target, {
        attacker,
        damage: 1,
        interval: 20,
        duration: FLUORITE.toxinDuration,
        particles: [
            "minecraft:mobspell_emitter",
            "minecraft:basic_smoke_particle"
        ],
        initialParticles: 12,
        tickParticles: 4
    });
}

// PARTÍCULAS DE LA NUBE
function spawnToxicParticles(dimension, center, radius) {
    for (let i = 0; i < 12; i++) {
        const angle = Math.random() * Math.PI * 2;
        const distance = Math.random() * radius;

        const position = {
            x: center.x + Math.cos(angle) * distance,
            y: center.y + Math.random() * 2,
            z: center.z + Math.sin(angle) * distance
        };

        try {
            dimension.spawnParticle(
                "minecraft:basic_smoke_particle",
                position
            );
        } catch {}

        try {
            dimension.spawnParticle(
                "minecraft:mobspell_emitter",
                position
            );
        } catch {}
    }
}

// EXPLOSIÓN VISUAL
function spawnToxicBurst(dimension, center) {
    for (let i = 0; i < 35; i++) {
        const angle = Math.random() * Math.PI * 2;
        const radius = Math.random() * FLUORITE.activeRadius;

        const position = {
            x: center.x + Math.cos(angle) * radius,
            y: center.y + Math.random() * 2,
            z: center.z + Math.sin(angle) * radius
        };

        try {
            dimension.spawnParticle(
                "minecraft:mobspell_emitter",
                position
            );
        } catch {}

        try {
            dimension.spawnParticle(
                "minecraft:basic_smoke_particle",
                position
            );
        } catch {}
    }
}

// PASIVA: TOXINA MINERAL
function handleFluoriteHit(event) {
    const attacker = event.attackingEntity;
    const target = event.hitEntity;

    if (!attacker || attacker.typeId !== "minecraft:player") return;
    if (!isValidEnemy(target)) return;
    if (event.hadEffect === false) return;

    if (Math.random() >= FLUORITE.passiveChance) return;

    applyFluoriteToxin(attacker, target);
}

// PRIMERA ENTRADA DE LA NUBE
function applyInitialExplosion(player, center, affected) {
    const entities = player.dimension.getEntities({
        location: center,
        maxDistance: FLUORITE.activeRadius
    });

    for (const entity of entities) {
        if (!isValidEnemy(entity)) continue;
        if (affected.has(entity.id)) continue;

        // Cada enemigo recibe los 5 puntos una sola vez por nube.
        affected.add(entity.id);

        applyToxicDamage(
            player,
            entity,
            FLUORITE.activeDamage
        );

        applyFluoriteToxin(player, entity);
    }

    spawnToxicBurst(player.dimension, center);
}

// CONTROLADOR DE LA NUBE
function startCloudController() {
    if (cloudIntervalId !== undefined) return;

    cloudIntervalId = system.runInterval(() => {
        for (const [cloudId, cloud] of activeClouds) {
            cloud.remaining -= FLUORITE.particleInterval;

            if (cloud.remaining <= 0) {
                activeClouds.delete(cloudId);
                continue;
            }

            const entities = cloud.dimension.getEntities({
                location: cloud.center,
                maxDistance: FLUORITE.activeRadius
            });

            for (const entity of entities) {
                if (!isValidEnemy(entity)) continue;

                // Daño extra de 5, solamente la primera vez.
                if (!cloud.affected.has(entity.id)) {
                    cloud.affected.add(entity.id);

                    applyToxicDamage(
                        cloud.attacker,
                        entity,
                        FLUORITE.activeDamage
                    );
                }

                // La toxina se renueva mientras esté dentro.
                applyFluoriteToxin(cloud.attacker, entity);
            }

            spawnToxicParticles(
                cloud.dimension,
                cloud.center,
                FLUORITE.activeRadius
            );
        }

        if (activeClouds.size === 0) {
            system.clearRun(cloudIntervalId);
            cloudIntervalId = undefined;
        }
    }, FLUORITE.particleInterval);
}

// ACTIVA: NUBE TÓXICA
function handleFluoriteUse(event) {
    const player = event.source;

    if (!player || player.typeId !== "minecraft:player") return;

    const now = system.currentTick;
    const readyAt = playerCooldowns.get(player.id) ?? 0;

    if (now < readyAt) {
        const remaining = Math.ceil((readyAt - now) / 20);

        player.sendMessage(
            `§aNube Tóxica estará lista en ${remaining} segundos.`
        );

        return;
    }

    if (!trySpendSwordMana(
        player,
        "orespawn:fluorite_sword",
        "Nube Tóxica"
    )) return;

    const center = {
        x: player.location.x,
        y: player.location.y,
        z: player.location.z
    };

    const affected = new Set();

    // Daño inicial y toxina para los enemigos presentes.
    applyInitialExplosion(player, center, affected);

    const cloudId = `${player.id}_${now}`;

    activeClouds.set(cloudId, {
        attacker: player,
        dimension: player.dimension,
        center,
        affected,
        remaining: FLUORITE.cloudDuration
    });

    playerCooldowns.set(
        player.id,
        now + FLUORITE.cooldown
    );

    startCloudController();

    player.sendMessage("§2☠ §a¡NUBE TÓXICA ACTIVADA!");
}

// REGISTRO
export function registerFluoriteSwordAbilities(registry) {
    registry.registerCustomComponent("orespawn:fluorite_sword_abilities", {
        onUse: handleFluoriteUse,
        onHitEntity: handleFluoriteHit
    });

    console.warn("[Orespawn] Habilidades de Fluorite registradas.");
}