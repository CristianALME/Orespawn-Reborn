import { system } from "@minecraft/server";
import { trySpendSwordMana } from "./manaCosts.js";

const SAPPHIRE = {
    passiveDuration: 40,
    activeDuration: 20,
    zoneDuration: 100,
    zoneEffectDuration: 40,
    radius: 5,
    particleInterval: 5,
    particlesPerBurst: 3,
    cooldown: 400,
    stunAmplifier: 255
};

const activeFreezes = new Map();
const activeZones = new Map();
const sapphireCooldowns = new Map();

let freezeIntervalId;
let zoneIntervalId;

// ==========================================
// EFECTOS DE CONGELAMIENTO
// ==========================================

function applySapphireEffects(target, duration) {
    if (!target || !target.isValid) return;

    try {
        target.addEffect("minecraft:freezing", duration);

        target.addEffect("minecraft:slowness", duration, {
            amplifier: 1,
            showParticles: false
        });
    } catch (error) {
        console.warn(`[Orespawn] Error en efectos Sapphire: ${error}`);
    }
}

// ==========================================
// PARTICULAS
// ==========================================

function spawnParticle(dimension, position) {
    try {
        dimension.spawnParticle(
            "minecraft:snowflake_particle",
            position
        );
    } catch (error) {
        console.warn(`[Orespawn] Error en partículas Sapphire: ${error}`);
    }
}

function spawnSapphireParticles(target) {
    if (!target || !target.isValid) return;

    const origin = target.location;

    for (let i = 0; i < SAPPHIRE.particlesPerBurst; i++) {
        spawnParticle(target.dimension, {
            x: origin.x + (Math.random() - 0.5) * 0.9,
            y: origin.y + 0.3 + Math.random() * 1.5,
            z: origin.z + (Math.random() - 0.5) * 0.9
        });
    }
}

// ==========================================
// PASIVA
// ==========================================

function startFreezeController() {
    if (freezeIntervalId !== undefined) return;

    freezeIntervalId = system.runInterval(() => {
        for (const [entityId, freeze] of activeFreezes) {
            if (!freeze.target.isValid) {
                activeFreezes.delete(entityId);
                continue;
            }

            freeze.remaining -= SAPPHIRE.particleInterval;

            spawnSapphireParticles(freeze.target);

            if (freeze.remaining <= 0) {
                activeFreezes.delete(entityId);
            }
        }

        if (activeFreezes.size === 0) {
            system.clearRun(freezeIntervalId);
            freezeIntervalId = undefined;
        }
    }, SAPPHIRE.particleInterval);
}

function applySapphireFreeze(event) {
    const attacker = event.attackingEntity;
    const target = event.hitEntity;

    if (!attacker || attacker.typeId !== "minecraft:player") return;
    if (!target || !target.isValid) return;

    applySapphireEffects(target, SAPPHIRE.passiveDuration);

    activeFreezes.set(target.id, {
        target,
        remaining: SAPPHIRE.passiveDuration
    });

    startFreezeController();
}

// ==========================================
// ONDA EXPANSIVA
// ==========================================

function applyInitialWave(player) {
    const center = player.location;

    const entities = player.dimension.getEntities({
        location: center,
        maxDistance: SAPPHIRE.radius
    });

    for (const entity of entities) {
        if (!entity.isValid || entity.id === player.id) continue;

        try {
            entity.addEffect("minecraft:freezing", SAPPHIRE.activeDuration);

            entity.addEffect("minecraft:slowness", SAPPHIRE.activeDuration, {
                amplifier: SAPPHIRE.stunAmplifier,
                showParticles: false
            });

            spawnSapphireParticles(entity);
        } catch (error) {
            console.warn(`[Orespawn] Error en onda glacial: ${error}`);
        }
    }

    for (let radius = 1; radius <= SAPPHIRE.radius; radius++) {
        const points = Math.max(12, radius * 12);

        for (let i = 0; i < points; i++) {
            const angle = (Math.PI * 2 * i) / points;

            spawnParticle(player.dimension, {
                x: center.x + Math.cos(angle) * radius,
                y: center.y + 0.15,
                z: center.z + Math.sin(angle) * radius
            });
        }
    }
}

// ==========================================
// CAMPO GLACIAL
// ==========================================

function spawnGlacialFloor(player) {
    const center = player.location;
    const dimension = player.dimension;

    const points = 40;

    for (let i = 0; i < points; i++) {
        const angle = (Math.PI * 2 * i) / points;

        spawnParticle(dimension, {
            x: center.x + Math.cos(angle) * SAPPHIRE.radius,
            y: center.y + 0.12,
            z: center.z + Math.sin(angle) * SAPPHIRE.radius
        });
    }

    for (const radius of [2, 3.5]) {
        for (let i = 0; i < 16; i++) {
            const angle = (Math.PI * 2 * i) / 16;

            spawnParticle(dimension, {
                x: center.x + Math.cos(angle) * radius,
                y: center.y + 0.12,
                z: center.z + Math.sin(angle) * radius
            });
        }
    }
}

function startGlacialZoneController() {
    if (zoneIntervalId !== undefined) return;

    zoneIntervalId = system.runInterval(() => {
        for (const [playerId, zone] of activeZones) {
            const player = zone.player;

            if (!player.isValid) {
                activeZones.delete(playerId);
                continue;
            }

            if (zone.waveRemaining > 0) {
                zone.waveRemaining -= SAPPHIRE.particleInterval;
                continue;
            }

            zone.remaining -= SAPPHIRE.particleInterval;

            if (zone.remaining <= 0) {
                activeZones.delete(playerId);
                continue;
            }

            const entities = player.dimension.getEntities({
                location: player.location,
                maxDistance: SAPPHIRE.radius
            });

            for (const entity of entities) {
                if (!entity.isValid || entity.id === player.id) continue;

                applySapphireEffects(
                    entity,
                    SAPPHIRE.zoneEffectDuration
                );

                spawnSapphireParticles(entity);
            }

            spawnGlacialFloor(player);
        }

        if (activeZones.size === 0) {
            system.clearRun(zoneIntervalId);
            zoneIntervalId = undefined;
        }
    }, SAPPHIRE.particleInterval);
}

// ==========================================
// ACTIVACION
// ==========================================

function handleSapphireUse(event) {
    const player = event.source;

    if (!player || player.typeId !== "minecraft:player") return;

    const now = system.currentTick;
    const readyAt = sapphireCooldowns.get(player.id) ?? 0;

    if (now < readyAt) {
        const remaining = Math.ceil((readyAt - now) / 20);

        player.sendMessage(
            `§bDominio Glacial estará listo en ${remaining} segundos.`
        );

        return;
    }

    if (!trySpendSwordMana(
        player,
        "orespawn:sapphire_sword",
        "Dominio Glacial"
    )) return;

    sapphireCooldowns.set(player.id, now + SAPPHIRE.cooldown);

    applyInitialWave(player);

    activeZones.set(player.id, {
        player,
        waveRemaining: 10,
        remaining: SAPPHIRE.zoneDuration
    });

    startGlacialZoneController();

    player.sendMessage("§b¡DOMINIO GLACIAL ACTIVADO!");
}

// ==========================================
// REGISTRO
// ==========================================

export function registerSapphireSwordAbilities(registry) {
    registry.registerCustomComponent(
        "orespawn:sapphire_sword_abilities",
        {
            onUse: handleSapphireUse,
            onHitEntity: applySapphireFreeze
        }
    );

    console.warn("[Orespawn] Habilidades de Sapphire registradas.");
}