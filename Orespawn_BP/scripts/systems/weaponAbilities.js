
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

// Entidades que ya están sufriendo hemorragia.
const activeBleeds = new Map();

// ======================================
// PASIVA: HEMORRAGIA
// ======================================

function applyRubyBleed(event) {
    const attacker = event.attackingEntity;
    const target = event.hitEntity;

    if (!attacker || attacker.typeId !== "minecraft:player") {
        return;
    }

    if (!target || !target.isValid) {
        return;
    }

    // Ruby no provoca hemorragia en jugadores.
    if (target.typeId === "minecraft:player") {
        return;
    }

    if (event.hadEffect === false) {
        return;
    }

    // Probabilidad de activación.
    if (Math.random() >= RUBY_BLEED.chance) {
        return;
    }

    // Evitamos acumular hemorragias sobre el mismo objetivo.
    if (activeBleeds.has(target.id)) {
        return;
    }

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
            console.warn(
                `[Orespawn] Error aplicando hemorragia: ${error}`
            );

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
// EFECTO VISUAL: SANGRE DE RUBY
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
            console.warn(
                `[Orespawn] Error creando partículas de Ruby: ${error}`
            );
        }
    }
}

// ======================================
// ACTIVA: RESURRECCIÓN CARMESÍ
// ======================================

// ======================================
// ACTIVA: RESURRECCIÓN CARMESÍ
// ======================================

function handleWeaponUse(event) {
    const player = event.source;

    if (!player || player.typeId !== "minecraft:player") {
        return;
    }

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
                onHitEntity: applyRubyBleed
            }
        );

        console.warn(
            "[Orespawn] Motor de habilidades registrado correctamente."
        );
    });
}
