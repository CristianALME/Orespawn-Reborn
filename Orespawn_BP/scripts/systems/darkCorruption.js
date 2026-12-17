import { world, system, EquipmentSlot } from "@minecraft/server";

// =============================================
// ORESPAWN REBORN
// CORRUPCIÓN OSCURA
// =============================================

const CONFIG = {
    swordId: "orespawn:black_opal_sword",
    chance: 0.75,
    durationTicks: 100,
    updateInterval: 5,
    particleInterval: 10,

    compatibleEntities: new Set([
        "minecraft:sheep"
    ]),

    particles: {
        black: "minecraft:basic_smoke_particle",
        purple: "minecraft:witchspell_emitter"
    }
};

const corrupted = new Map();
let initialized = false;

// =============================================
// VALIDACIÓN
// =============================================

function isValid(entity) {
    try {
        return !!entity && entity.isValid;
    } catch {
        return false;
    }
}

function isCompatible(entity) {
    return isValid(entity) &&
        CONFIG.compatibleEntities.has(entity.typeId);
}

function hasBlackOpal(player) {
    try {
        const equipment = player.getComponent("minecraft:equippable");
        const weapon = equipment?.getEquipment(EquipmentSlot.Mainhand);

        return weapon?.typeId === CONFIG.swordId;
    } catch {
        return false;
    }
}

// =============================================
// INICIAR CORRUPCIÓN
// =============================================

function startCorruption(entity) {
    if (!isCompatible(entity)) return;
    if (corrupted.has(entity.id)) return;

    try {
        entity.triggerEvent("orespawn:dark_corruption_start");
    } catch (error) {
        console.warn(
            `[Orespawn] Error iniciando corrupción: ${error}`
        );
        return;
    }

    corrupted.set(entity.id, {
        entity,
        remaining: CONFIG.durationTicks,
        particleTimer: 0
    });

    console.warn(
        `[Orespawn] Corrupción activada: ${entity.typeId}`
    );
}

// =============================================
// FINALIZAR CORRUPCIÓN
// =============================================

function endCorruption(id) {
    const data = corrupted.get(id);
    if (!data) return;

    if (isValid(data.entity)) {
        try {
            data.entity.triggerEvent(
                "orespawn:dark_corruption_end"
            );
        } catch {
            // Entidad desaparecida.
        }
    }

    corrupted.delete(id);
}

// =============================================
// PARTÍCULAS
// =============================================

function spawnParticles(entity) {
    if (!isValid(entity)) return;

    const location = entity.location;

    try {
        entity.dimension.spawnParticle(
            CONFIG.particles.black,
            {
                x: location.x,
                y: location.y + 0.8,
                z: location.z
            }
        );

        entity.dimension.spawnParticle(
            CONFIG.particles.purple,
            {
                x: location.x,
                y: location.y + 0.8,
                z: location.z
            }
        );
    } catch {
        // Las partículas no detienen el sistema.
    }
}

// =============================================
// ACTUALIZACIÓN
// =============================================

function updateCorruptions() {
    for (const [id, data] of corrupted) {
        if (!isValid(data.entity)) {
            corrupted.delete(id);
            continue;
        }

        data.remaining -= CONFIG.updateInterval;
        data.particleTimer += CONFIG.updateInterval;

        if (data.particleTimer >= CONFIG.particleInterval) {
            data.particleTimer = 0;
            spawnParticles(data.entity);
        }

        if (data.remaining <= 0) {
            endCorruption(id);
        }
    }
}

// =============================================
// DETECTAR GOLPES
// =============================================

function onEntityHurt(event) {
    const attacker = event.damageSource?.damagingEntity;
    const target = event.hurtEntity;

    if (!attacker || !target) return;
    if (attacker.typeId !== "minecraft:player") return;
    if (!hasBlackOpal(attacker)) return;
    if (!isCompatible(target)) return;
    if (corrupted.has(target.id)) return;

    if (Math.random() >= CONFIG.chance) return;

    startCorruption(target);
}

// =============================================
// INICIALIZACIÓN
// =============================================

export function initializeDarkCorruption() {
    if (initialized) return;

    initialized = true;

    world.afterEvents.entityHurt.subscribe(onEntityHurt);

    system.runInterval(
        updateCorruptions,
        CONFIG.updateInterval
    );

    console.warn(
        "[Orespawn] Corrupción Oscura inicializada correctamente."
    );
}
