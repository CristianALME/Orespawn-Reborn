import { system, EntityDamageCause } from "@minecraft/server";
import {
    hasEnoughSwordMana,
    spendSwordMana
} from "./manaCosts.js";

const TOPAZ = {
    hitsRequired: 3,
    chainTargets: 3,
    chainRadius: 5,
    chainDamage: 5,
    chainParticles: 8,
    lightningRange: 30,
    activeCooldown: 200
};

const playerHitCounters = new Map();
const playerCooldowns = new Map();

// ==========================================
// PARTICULAS ELECTRICAS
// ==========================================

function spawnElectricParticles(entity, amount = 8) {
    if (!entity || !entity.isValid) return;

    const origin = entity.location;

    for (let i = 0; i < amount; i++) {
        const angle = Math.random() * Math.PI * 2;
        const radius = Math.random() * 0.6;

        try {
            entity.dimension.spawnParticle(
                "minecraft:basic_flame_particle",
                {
                    x: origin.x + Math.cos(angle) * radius,
                    y: origin.y + 0.3 + Math.random() * 1.5,
                    z: origin.z + Math.sin(angle) * radius
                }
            );
        } catch (error) {
            console.warn(`[Orespawn] Error en partículas Topaz: ${error}`);
        }
    }
}

function spawnElectricArc(dimension, start, end) {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const dz = end.z - start.z;

    const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
    const steps = Math.max(2, Math.ceil(distance * 3));

    for (let i = 0; i <= steps; i++) {
        const progress = i / steps;

        try {
            dimension.spawnParticle(
                "minecraft:basic_flame_particle",
                {
                    x: start.x + dx * progress,
                    y: start.y + dy * progress,
                    z: start.z + dz * progress
                }
            );
        } catch (error) {
            console.warn(`[Orespawn] Error creando arco eléctrico: ${error}`);
            return;
        }
    }
}

// ==========================================
// APLICACION DEL DAÑO ELECTRICO
// ==========================================

function applyElectricDamage(attacker, target) {
    if (!attacker?.isValid || !target?.isValid) {
        return false;
    }

    try {
        const applied = target.applyDamage(TOPAZ.chainDamage, {
            cause: EntityDamageCause.entityAttack,
            damagingEntity: attacker
        });

        console.warn(
            `[Orespawn Topaz] Daño eléctrico: ${target.typeId} | Aplicado: ${applied}`
        );

        return applied;
    } catch (error) {
        console.warn(
            `[Orespawn Topaz] No se pudo dañar ${target.typeId}: ${error}`
        );

        return false;
    }
}

// ==========================================
// PASIVA: SOBRECARGA ELECTRICA
// ==========================================

function activateElectricChain(attacker, initialTarget) {
    const affected = new Set([initialTarget.id]);

    let currentTarget = initialTarget;

    // Descarga sobre el objetivo inicial.
    applyElectricDamage(attacker, currentTarget);
    spawnElectricParticles(currentTarget, TOPAZ.chainParticles);

    // Tres saltos adicionales.
    for (let jump = 0; jump < TOPAZ.chainTargets; jump++) {
        if (!currentTarget.isValid) break;

        const nearby = currentTarget.dimension.getEntities({
            location: currentTarget.location,
            maxDistance: TOPAZ.chainRadius
        });

        const candidates = nearby
            .filter(entity =>
                entity.isValid &&
                entity.typeId !== "minecraft:player" &&
                entity.id !== attacker.id &&
                !affected.has(entity.id)
            )
            .sort((a, b) => {
                const distanceA =
                    Math.pow(a.location.x - currentTarget.location.x, 2) +
                    Math.pow(a.location.y - currentTarget.location.y, 2) +
                    Math.pow(a.location.z - currentTarget.location.z, 2);

                const distanceB =
                    Math.pow(b.location.x - currentTarget.location.x, 2) +
                    Math.pow(b.location.y - currentTarget.location.y, 2) +
                    Math.pow(b.location.z - currentTarget.location.z, 2);

                return distanceA - distanceB;
            });

        if (candidates.length === 0) break;

        const nextTarget = candidates[0];

        spawnElectricArc(
            currentTarget.dimension,
            currentTarget.location,
            nextTarget.location
        );

        applyElectricDamage(attacker, nextTarget);
        spawnElectricParticles(nextTarget, TOPAZ.chainParticles);

        affected.add(nextTarget.id);
        currentTarget = nextTarget;
    }

    attacker.sendMessage("§e⚡ ¡SOBRECARGA ELÉCTRICA!");
}

// ==========================================
// CONTADOR DE GOLPES
// ==========================================

function handleTopazHit(event) {
    const attacker = event.attackingEntity;
    const target = event.hitEntity;

    if (!attacker || attacker.typeId !== "minecraft:player") return;
    if (!target || !target.isValid) return;
    if (target.typeId === "minecraft:player") return;
    if (event.hadEffect === false) return;

    const hits = (playerHitCounters.get(attacker.id) ?? 0) + 1;

    if (hits >= TOPAZ.hitsRequired) {
        playerHitCounters.set(attacker.id, 0);
        activateElectricChain(attacker, target);
        return;
    }

    playerHitCounters.set(attacker.id, hits);
}

// ==========================================
// ACTIVA: TRUENO CELESTIAL
// ==========================================

function getLightningTarget(player) {
    const entityHits = player.getEntitiesFromViewDirection({
        maxDistance: TOPAZ.lightningRange
    });

    const blockHit = player.getBlockFromViewDirection({
        maxDistance: TOPAZ.lightningRange
    });

    let nearestEntityHit;

    for (const hit of entityHits) {
        if (!hit.entity || !hit.entity.isValid) continue;

        if (!nearestEntityHit || hit.distance < nearestEntityHit.distance) {
            nearestEntityHit = hit;
        }
    }

    if (
        nearestEntityHit &&
        (!blockHit || nearestEntityHit.distance < blockHit.distance)
    ) {
        return nearestEntityHit.entity.location;
    }

    if (blockHit) {
        // faceLocation es RELATIVO a la esquina del bloque
        // (0..1), no absoluto: hay que sumarle la posicion
        // del bloque golpeado, igual que en Alejandrita v3.
        const blockLoc = blockHit.block.location;
        return {
            x: blockLoc.x + blockHit.faceLocation.x,
            y: blockLoc.y + blockHit.faceLocation.y,
            z: blockLoc.z + blockHit.faceLocation.z
        };
    }

    const head = player.getHeadLocation();
    const direction = player.getViewDirection();

    return {
        x: head.x + direction.x * TOPAZ.lightningRange,
        y: head.y + direction.y * TOPAZ.lightningRange,
        z: head.z + direction.z * TOPAZ.lightningRange
    };
}

function handleTopazUse(event) {
    const player = event.source;

    if (!player || player.typeId !== "minecraft:player") return;

    const now = system.currentTick;
    const readyAt = playerCooldowns.get(player.id) ?? 0;

    if (now < readyAt) {
        const remaining = Math.ceil((readyAt - now) / 20);
        player.sendMessage(
            `§eTrueno Celestial estará listo en ${remaining} segundos.`
        );
        return;
    }

    if (!hasEnoughSwordMana(
        player,
        "orespawn:topaz_sword",
        "Trueno Celestial"
    )) return;

    try {
        const location = getLightningTarget(player);
        // Arreglo 2026-12-17: apuntando cerca el rayo
        // fallaba porque el punto caia dentro del bloque/
        // entidad. Se levanta el punto y, si aun falla,
        // se reintenta mas alto y con comando.
        let spawned = false;
        for (const dy of [0.5, 1.5, 3]) {
            try {
                player.dimension.spawnEntity("minecraft:lightning_bolt", {
                    x: location.x, y: location.y + dy, z: location.z
                });
                spawned = true;
                break;
            } catch {}
        }
        if (!spawned) {
            player.dimension.runCommand(
                `summon lightning_bolt ${location.x} ${location.y + 1} ${location.z}`
            );
        }

        // El rayo ya cayo: ahora si se cobra.
        spendSwordMana(player, "orespawn:topaz_sword");

        playerCooldowns.set(
            player.id,
            now + TOPAZ.activeCooldown
        );

        player.sendMessage("§e⚡ ¡TRUENO CELESTIAL!");
    } catch (error) {
        console.warn(`[Orespawn] Error invocando Trueno Celestial: ${error}`);
        player.sendMessage("§cNo se pudo invocar el rayo.");
    }
}

// ==========================================
// REGISTRO
// ==========================================

export function registerTopazSwordAbilities(registry) {
    registry.registerCustomComponent(
        "orespawn:topaz_sword_abilities",
        {
            onUse: handleTopazUse,
            onHitEntity: handleTopazHit
        }
    );

    console.warn("[Orespawn] Habilidades de Topaz registradas.");
}