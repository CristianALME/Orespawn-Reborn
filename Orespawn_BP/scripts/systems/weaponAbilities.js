import { system } from "@minecraft/server";
import { resurrectRubyEnemies } from "./rubyResurrection.js";

// ======================================
// CONFIGURACIÓN DE RUBY
// ======================================

const RUBY_BLEED = {
    chance: 0.20,
    damage: 1,
    interval: 20,
    duration: 4
};

const activeBleeds = new Map();

// ======================================
// CONFIGURACIÓN DE SAPPHIRE
// ======================================

const SAPPHIRE_FREEZE = {
    duration: 40,
    particleInterval: 5,
    particlesPerBurst: 3
};

const activeFreezes = new Map();

// ======================================
// PASIVA: HEMORRAGIA DE RUBY
// ======================================

function applyRubyBleed(event) {
    if (event.itemStack?.typeId !== "orespawn:ruby_sword") {
        return;
    }

    const attacker = event.attackingEntity;
    const target = event.hitEntity;

    if (!attacker || attacker.typeId !== "minecraft:player") return;
    if (!target || !target.isValid) return;
    if (target.typeId === "minecraft:player") return;
    if (event.hadEffect === false) return;

    if (Math.random() >= RUBY_BLEED.chance) return;
    if (activeBleeds.has(target.id)) return;

    attacker.sendMessage("§c¡HEMORRAGIA! §7Ruby ha provocado sangrado.");
    spawnRubyBloodParticles(target, 12);

    let remainingHits = RUBY_BLEED.duration;
    let intervalId;

    intervalId = system.runInterval(() => {
        if (!target.isValid) {
            system.clearRun(intervalId);
            activeBleeds.delete(target.id);
            return;
        }

        try {
            target.applyDamage(RUBY_BLEED.damage);
            spawnRubyBloodParticles(target, 4);
        } catch (error) {
            console.warn(`[Orespawn] Error aplicando hemorragia: ${error}`);
            system.clearRun(intervalId);
            activeBleeds.delete(target.id);
            return;
        }

        remainingHits--;

        if (remainingHits <= 0) {
            system.clearRun(intervalId);
            activeBleeds.delete(target.id);
        }
    }, RUBY_BLEED.interval);

    activeBleeds.set(target.id, intervalId);
}

// ======================================
// PARTÍCULAS DE RUBY
// ======================================

function spawnRubyBloodParticles(target, amount = 4) {
    if (!target.isValid) return;

    const origin = target.location;

    for (let i = 0; i < amount; i++) {
        const position = {
            x: origin.x + (Math.random() - 0.5) * 0.8,
            y: origin.y + 0.3 + Math.random() * 1.3,
            z: origin.z + (Math.random() - 0.5) * 0.8
        };

        try {
            target.dimension.spawnParticle(
                "minecraft:redstone_wire_dust_particle",
                position
            );
        } catch (error) {
            console.warn(`[Orespawn] Error creando partículas de Ruby: ${error}`);
        }
    }
}

// ======================================
// PASIVA: CONGELACIÓN DE SAPPHIRE
// ======================================

function applySapphireFreeze(event) {
    if (event.itemStack?.typeId !== "orespawn:sapphire_sword") {
        return;
    }

    const attacker = event.attackingEntity;
    const target = event.hitEntity;

    if (!attacker || attacker.typeId !== "minecraft:player") return;
    if (!target || !target.isValid) return;

    try {
        target.addEffect(
            "minecraft:freezing",
            SAPPHIRE_FREEZE.duration
        );

        // Reinicia el temporizador si el objetivo ya estaba congelado.
        activeFreezes.set(target.id, {
            target,
            remaining: SAPPHIRE_FREEZE.duration
        });

    } catch (error) {
        console.warn(
            `[Orespawn] No se pudo congelar ${target.typeId}: ${error}`
        );
    }
}

// ======================================
// PARTÍCULAS DE HIELO
// ======================================

function spawnSapphireParticles(target) {
    if (!target.isValid) return;

    const origin = target.location;

    for (let i = 0; i < SAPPHIRE_FREEZE.particlesPerBurst; i++) {
        const position = {
            x: origin.x + (Math.random() - 0.5) * 0.9,
            y: origin.y + 0.3 + Math.random() * 1.5,
            z: origin.z + (Math.random() - 0.5) * 0.9
        };

        try {
            target.dimension.spawnParticle(
                "minecraft:snowflake_particle",
                position
            );
        } catch (error) {
            console.warn(
                `[Orespawn] Error creando partículas de Sapphire: ${error}`
            );
        }
    }
}

// ======================================
// CONTROL DE CONGELACIÓN
// ======================================

system.runInterval(() => {
    for (const [entityId, freeze] of activeFreezes) {
        if (!freeze.target.isValid) {
            activeFreezes.delete(entityId);
            continue;
        }

        freeze.remaining -= SAPPHIRE_FREEZE.particleInterval;

        spawnSapphireParticles(freeze.target);

        if (freeze.remaining <= 0) {
            activeFreezes.delete(entityId);
        }
    }
}, SAPPHIRE_FREEZE.particleInterval);

// ======================================
// ACTIVA: RESURRECCIÓN CARMESÍ DE RUBY
// ======================================

function handleWeaponUse(event) {
    if (event.itemStack?.typeId !== "orespawn:ruby_sword") {
        return;
    }

    const player = event.source;

    if (!player || player.typeId !== "minecraft:player") return;

    resurrectRubyEnemies(player);
}

// ======================================
// REGISTRO DEL COMPONENTE
// ======================================

export function initializeWeaponAbilities() {
    system.beforeEvents.startup.subscribe((event) => {
        event.itemComponentRegistry.registerCustomComponent(
            "orespawn:weapon_abilities",
            {
                onUse: handleWeaponUse,
                onHitEntity(event) {
                    applyRubyBleed(event);
                    applySapphireFreeze(event);
                }
            }
        );

        console.warn(
            "[Orespawn] Habilidades Ruby y Sapphire registradas."
        );
    });
}