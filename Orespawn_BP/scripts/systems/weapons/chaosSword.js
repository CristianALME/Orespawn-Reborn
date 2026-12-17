import { system, EntityDamageCause } from "@minecraft/server";
import { getEntityRelation } from "../entityRelations.js";
import { trySpendSwordMana } from "./manaCosts.js";

const CHAOS = {
    passiveChance: 0.75,
    burnDuration: 5,
    activeDistance: 20,
    explosionRadius: 1.5,
    directDamage: 6,
    cooldown: 600,
    particleInterval: 5,
    pathWidth: 2.5,
    verticalTolerance: 5
};

const cooldowns = new Map();
const burningEntities = new Map();

function isValidEnemy(entity) {
    if (!entity?.isValid) return false;

    const relation = getEntityRelation(entity);

    return relation === "hostile" || relation === "boss";
}

// ======================================================
// PASIVA: INCINERACION
// ======================================================

function applyIncineration(target) {
    if (!isValidEnemy(target)) return;
    if (Math.random() >= CHAOS.passiveChance) return;

    try {
        target.setOnFire(CHAOS.burnDuration, true);

        burningEntities.set(target.id, {
            entity: target,
            endTick: system.currentTick + CHAOS.burnDuration * 20
        });

        target.dimension.spawnParticle(
            "minecraft:basic_flame_particle",
            {
                x: target.location.x,
                y: target.location.y + 1,
                z: target.location.z
            }
        );
    } catch {
        // La entidad puede desaparecer durante el efecto.
    }
}

system.runInterval(() => {
    for (const [id, data] of burningEntities) {
        const { entity, endTick } = data;

        if (!entity?.isValid || system.currentTick >= endTick) {
            burningEntities.delete(id);
            continue;
        }

        try {
            entity.dimension.spawnParticle(
                "minecraft:basic_flame_particle",
                {
                    x: entity.location.x,
                    y: entity.location.y + 1,
                    z: entity.location.z
                }
            );
        } catch {
            burningEntities.delete(id);
        }
    }
}, CHAOS.particleInterval);

// ======================================================
// CAMINO DE LA DESTRUCCION: SUELO
// ======================================================

function isAir(block) {
    return block &&
        (
            block.typeId === "minecraft:air" ||
            block.typeId === "minecraft:cave_air" ||
            block.typeId === "minecraft:void_air"
        );
}

function isLiquid(block) {
    return !block ||
        block.typeId === "minecraft:water" ||
        block.typeId === "minecraft:flowing_water" ||
        block.typeId === "minecraft:lava" ||
        block.typeId === "minecraft:flowing_lava"
            ;
}

function findGround(dimension, x, z, referenceY) {
    const blockX = Math.floor(x);
    const blockZ = Math.floor(z);
    const startY = Math.floor(referenceY) + 3;
    const minY = Math.floor(referenceY) - 8;

    for (let y = startY; y >= minY; y--) {
        try {
            const candidate = dimension.getBlock({
                x: blockX,
                y,
                z: blockZ
            });

            const support = dimension.getBlock({
                x: blockX,
                y: y - 1,
                z: blockZ
            });

            if (!isAir(candidate)) continue;
            if (isAir(support) || isLiquid(support)) continue;

            return {
                x: blockX + 0.5,
                y,
                z: blockZ + 0.5
            };
        } catch {
            continue;
        }
    }

    return undefined;
}

function placeRealFire(dimension, x, z, referenceY) {
    const ground = findGround(dimension, x, z, referenceY);

    if (!ground) return false;

    try {
        const block = dimension.getBlock({
            x: Math.floor(ground.x),
            y: ground.y,
            z: Math.floor(ground.z)
        });

        block.setType("minecraft:fire");

        dimension.spawnParticle(
            "minecraft:basic_flame_particle",
            {
                x: ground.x,
                y: ground.y + 0.15,
                z: ground.z
            }
        );

        return block.typeId === "minecraft:fire";
    } catch {
        return false;
    }
}

function createFirePath(dimension, origin, direction) {
    let placed = 0;

    for (let distance = 1; distance <= CHAOS.activeDistance; distance++) {
        const x = origin.x + direction.x * distance;
        const z = origin.z + direction.z * distance;

        if (placeRealFire(dimension, x, z, origin.y)) {
            placed++;
        }
    }

    return placed;
}

// ======================================================
// DETECCION DE ENEMIGOS
// ======================================================

function getPathProjection(point, origin, direction) {
    const dx = point.x - origin.x;
    const dz = point.z - origin.z;

    const projection = dx * direction.x + dz * direction.z;

    if (projection < 0.5 || projection > CHAOS.activeDistance + 1) {
        return null;
    }

    const perpendicular = Math.abs(
        dx * direction.z - dz * direction.x
    );

    if (perpendicular > CHAOS.pathWidth) {
        return null;
    }

    if (Math.abs(point.y - origin.y) > CHAOS.verticalTolerance) {
        return null;
    }

    return projection;
}

// ======================================================
// EXPLOSION Y DANIO INDIVIDUAL
// ======================================================

function damageChaosTarget(player, target) {
    if (!player?.isValid || !target?.isValid) return false;
    if (!isValidEnemy(target)) return false;

    let damaged = false;

    try {
        // Explosion visual sin destruir bloques.
        const explosionCreated = player.dimension.createExplosion(
            {
                x: target.location.x,
                y: target.location.y + 0.5,
                z: target.location.z
            },
            CHAOS.explosionRadius,
            {
                breaksBlocks: false,
                causesFire: false,
                source: player
            }
        );

        // El dano directo garantiza que el objetivo
        // reciba el impacto aunque la explosion no lo alcance.
        const directHit = target.applyDamage(
            CHAOS.directDamage,
            {
                cause: EntityDamageCause.entityAttack,
                damagingEntity: player
            }
        );

        damaged = directHit === true;

        // Quemadura individual de cinco segundos.
        if (target.isValid) {
            target.setOnFire(CHAOS.burnDuration, true);

            burningEntities.set(target.id, {
                entity: target,
                endTick: system.currentTick + CHAOS.burnDuration * 20
            });
        }

        try {
            player.dimension.spawnParticle(
                "minecraft:basic_flame_particle",
                {
                    x: target.location.x,
                    y: target.location.y + 1,
                    z: target.location.z
                }
            );
        } catch {
            // Continuar aunque falle la particula.
        }

        console.warn(
            `[Orespawn Chaos] Objetivo: ${target.typeId} | Explosion: ${explosionCreated} | Danio: ${directHit}`
        );

        return damaged;
    } catch (error) {
        console.warn(
            `[Orespawn Chaos] Error contra ${target.typeId}: ${error}`
        );

        return false;
    }
}

// ======================================================
// ACTIVA: CAMINO DE LA DESTRUCCION
// ======================================================

function activateChaos(player) {
    if (!player?.isValid) return;

    const now = system.currentTick;
    const previous = cooldowns.get(player.id) ?? -Infinity;
    const remaining = CHAOS.cooldown - (now - previous);

    if (remaining > 0) {
        player.sendMessage(
            `\u00A7cCamino de la Destruccion disponible en ${Math.ceil(remaining / 20)} segundos.`
        );
        return;
    }

    const view = player.getViewDirection();

    const horizontalLength = Math.sqrt(
        view.x * view.x + view.z * view.z
    );

    if (horizontalLength < 0.001) return;

    if (!trySpendSwordMana(
        player,
        "orespawn:chaos_sword",
        "Camino de la Destrucción"
    )) return;

    cooldowns.set(player.id, now);

    player.sendMessage(
        "\u00A74\u2620 CAMINO DE LA DESTRUCCION \u00A7c\u00A7lFUEGO!"
    );

    const dimension = player.dimension;
    const origin = { ...player.location };

    const direction = {
        x: view.x / horizontalLength,
        z: view.z / horizontalLength
    };

    // Primero crea el camino de fuego.
    const fireCount = createFirePath(
        dimension,
        origin,
        direction
    );

    // Buscar entidades cercanas.
    const entities = dimension.getEntities({
        location: origin,
        maxDistance: CHAOS.activeDistance + CHAOS.pathWidth + 2
    });

    const affected = new Set();
    let hitCount = 0;

    for (const entity of entities) {
        if (entity.id === player.id) continue;
        if (affected.has(entity.id)) continue;
        if (!isValidEnemy(entity)) continue;

        const projection = getPathProjection(
            entity.location,
            origin,
            direction
        );

        if (projection === null) continue;

        affected.add(entity.id);

        if (damageChaosTarget(player, entity)) {
            hitCount++;
        }
    }

    player.sendMessage(
        `\u00A7cCamino creado: ${fireCount} bloques de fuego. Objetivos alcanzados: ${hitCount}.`
    );

    console.warn(
        `[Orespawn Chaos] Fuego colocado: ${fireCount} | Entidades detectadas: ${affected.size} | Danio confirmado: ${hitCount}`
    );
}

// ======================================================
// REGISTRO DEL COMPONENTE
// ======================================================

export function registerChaosSwordAbilities(registry) {
    registry.registerCustomComponent(
        "orespawn:chaos_sword_abilities",
        {
            onHitEntity(event) {
                if (!event.attackingEntity?.isValid) return;
                if (event.hadEffect === false) return;

                applyIncineration(event.hitEntity);
            },

            onUse(event) {
                activateChaos(event.source);
            }
        }
    );
}