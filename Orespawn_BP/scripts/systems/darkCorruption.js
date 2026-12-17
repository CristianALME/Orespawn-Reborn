import { world, system, EquipmentSlot } from "@minecraft/server";

// =============================================
// ORESPAWN REBORN
// CORRUPCIÓN OSCURA
// =============================================

const CONFIG = {
    swordId: "orespawn:black_opal_sword",
    chance: 1.0, // siempre hipnotiza al golpear
    durationTicks: 600, // 30 segundos
    updateInterval: 5,
    particleInterval: 10,

    // Condicion especial: contra estos pasivos la espada solo
    // hace 2 de dano, para no matarlos antes de hipnotizarlos.
    passiveDamageCap: 2,

    compatibleEntities: new Set([
        "minecraft:sheep", "minecraft:cow", "minecraft:mooshroom",
        "minecraft:pig", "minecraft:chicken", "minecraft:rabbit",
        "minecraft:horse", "minecraft:donkey", "minecraft:mule",
        "minecraft:llama", "minecraft:trader_llama", "minecraft:turtle",
        "minecraft:cat", "minecraft:ocelot", "minecraft:parrot",
        "minecraft:fox", "minecraft:armadillo", "minecraft:sniffer",
        "minecraft:villager", "minecraft:villager_v2", "minecraft:wandering_trader",
        "minecraft:iron_golem", "minecraft:snow_golem", "minecraft:copper_golem"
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

function applyBuffs(entity) {
    // Speed I = +20% y Resistance I = -20% de dano recibido:
    // los escalones vanilla mas cercanos al +25% pedido.
    try { entity.addEffect("speed", 40, { amplifier: 0, showParticles: false }); } catch {}
    try { entity.addEffect("resistance", 40, { amplifier: 0, showParticles: false }); } catch {}
}

function startCorruption(entity) {
    if (!isCompatible(entity)) return;

    const existing = corrupted.get(entity.id);
    if (existing) { existing.remaining = CONFIG.durationTicks; return; }

    // Todos los compatibles tienen grupo de corrupcion con IA
    // nativa en su override vanilla (la oveja ya lo tenia; el
    // resto va en este zip). El script ya no empuja ni pega.
    try {
        entity.triggerEvent("orespawn:dark_corruption_start");
    } catch (error) {
        console.warn(`[Orespawn] Error iniciando corrupcion: ${error}`);
        return;
    }
    applyBuffs(entity);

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
            data.entity.triggerEvent("orespawn:dark_corruption_end");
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
        applyBuffs(data.entity);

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

    // Red de seguridad: si Fuerza subio el dano por encima de 2
    // despues del cap, se devuelve el exceso. Neto: solo 2.
    if (event.damage > CONFIG.passiveDamageCap) {
        try {
            const health = target.getComponent("minecraft:health");
            health.setCurrentValue(Math.min(
                health.effectiveMax,
                health.currentValue + (event.damage - CONFIG.passiveDamageCap)
            ));
        } catch {}
    }

    if (Math.random() >= CONFIG.chance) return;

    startCorruption(target);
}


// =============================================
// BOLAS DE NIEVE DEL GOLEM HIPNOTIZADO: 2 DE DANO
// Solo si el que disparo es un snow_golem hipnotizado;
// las bolas del jugador quedan vanilla. Contra blaze
// no se suma: vanilla ya les hace 3.
// =============================================

function onProjectileHitEntity(event) {
    try {
        if (event.projectile?.typeId !== "minecraft:snowball") return;
        const source = event.source;
        if (!source || source.typeId !== "minecraft:snow_golem") return;
        if (!corrupted.has(source.id)) return;
        const target = event.getEntityHit()?.entity;
        if (!isValid(target)) return;
        if (target.typeId === "minecraft:player") return;
        if (target.typeId === "minecraft:blaze") return;
        const family = target.getComponent("minecraft:type_family");
        if (family?.hasTypeFamily("ruby_mobs")) return;
        if (family?.hasTypeFamily("orespawn_ruby_ally")) return;
        if (family?.hasTypeFamily("orespawn_boss")) return;
        target.applyDamage(2, { damagingEntity: source });
    } catch {}
}

// =============================================
// INICIALIZACIÓN
// =============================================

export function initializeDarkCorruption() {
    if (initialized) return;

    initialized = true;

    // Condicion especial ANTES de aplicar el dano: contra un
    // pasivo compatible, la espada solo hace 2 de dano.
    world.beforeEvents.entityHurt.subscribe((event) => {
        const attacker = event.damageSource?.damagingEntity;
        if (!attacker || attacker.typeId !== "minecraft:player") return;
        if (!hasBlackOpal(attacker)) return;
        if (!isCompatible(event.hurtEntity)) return;
        if (event.damage > CONFIG.passiveDamageCap) {
            event.damage = CONFIG.passiveDamageCap;
        }
    });

    world.afterEvents.entityHurt.subscribe(onEntityHurt);
    world.afterEvents.projectileHitEntity.subscribe(onProjectileHitEntity);

    system.runInterval(
        updateCorruptions,
        CONFIG.updateInterval
    );

    console.warn(
        "[Orespawn] Corrupcion Oscura v4: aldeano v2 y golems hipnotizables, bolas de nieve 2 de dano, hipnosis 30s, dano a pasivos limitado a 2."
    );
}
