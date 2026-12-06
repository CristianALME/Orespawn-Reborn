
import { system } from "@minecraft/server";

import {
    getRubyKillHistory,
    updateRubyKillHistory
} from "./rubyKillHistory.js";

// ======================================
// CONFIGURACION
// ======================================

const SUMMON_TAG = "orespawn:ruby_summon";

const LIFETIME_TICKS = 600;
const TARGET_INTERVAL = 10;

const SPAWN_OFFSETS = [
    { x: 2, z: 0 },
    { x: -1, z: 2 },
    { x: -1, z: -2 }
];

// ======================================
// VARIANTES PERSONALIZADAS DE RUBY
// ======================================

const RUBY_CUSTOM_VARIANTS = {
    "minecraft:zombie": "orespawn:ruby_zombie",
    "minecraft:creeper": "orespawn:ruby_creeper"
};

function getRubySummonType(originalTypeId) {
    return RUBY_CUSTOM_VARIANTS[originalTypeId]
        ?? originalTypeId;
}

// ======================================
// EFECTO VISUAL: AURA CARMESI ORBITAL
// ======================================

function spawnRubySummonParticles(summon, phase = 0) {
    try {
        if (!summon.isValid) return;

        const origin = summon.location;

        const particleCount = 4;
        const radius = 0.55;

        for (let i = 0; i < particleCount; i++) {
            const angle =
                phase + (i * Math.PI * 2 / particleCount);

            const position = {
                x: origin.x + Math.cos(angle) * radius,
                y: origin.y + 0.4 + (i % 2) * 0.75,
                z: origin.z + Math.sin(angle) * radius
            };

            summon.dimension.spawnParticle(
                "minecraft:redstone_wire_dust_particle",
                position
            );
        }

    } catch (error) {
        console.warn(
            `[Orespawn] Error creando aura carmesi: ${error}`
        );
    }
}

// ======================================
// COMPORTAMIENTO DE CRIATURAS INVOCADAS
// ======================================

function initializeSummonAI(summon) {
    let particlePhase = 0;

    const intervalId = system.runInterval(() => {
        try {
            if (!summon.isValid) {
                system.clearRun(intervalId);
                return;
            }

            // Actualizar aura carmesí.
            spawnRubySummonParticles(
                summon,
                particlePhase
            );

            // Rotación visual de las partículas.
            particlePhase += Math.PI / 4;

            if (particlePhase >= Math.PI * 2) {
                particlePhase -= Math.PI * 2;
            }

        } catch (error) {
            system.clearRun(intervalId);

            console.warn(
                `[Orespawn] Error actualizando aura Ruby: ${error}`
            );
        }

    }, TARGET_INTERVAL);

    // ==================================
    // DESAPARICION A LOS 30 SEGUNDOS
    // ==================================

    system.runTimeout(() => {
        system.clearRun(intervalId);

        try {
            if (summon.isValid) {
                summon.remove();
            }
        } catch {
            // La criatura pudo desaparecer antes.
        }

    }, LIFETIME_TICKS);
}

// ======================================
// PREPARAR CRIATURA
// ======================================

function prepareSummon(summon, snapshot) {
    summon.addTag(SUMMON_TAG);

    summon.nameTag = snapshot.nameTag
        ? `§c${snapshot.nameTag}`
        : "§cResucitado";

    initializeSummonAI(summon);
}

// ======================================
// INVOCAR CRIATURAS
// ======================================

export function resurrectRubyEnemies(player) {
    const history = getRubyKillHistory(player);

    if (history.length === 0) {
        player.sendMessage(
            "§cRuby no recuerda ninguna víctima."
        );
        return;
    }

    let spawnedCount = 0;
    let remaining = [];

    for (let i = 0; i < history.length; i++) {
        const enemy = history[i];
        let summon;

        try {
            const offset = SPAWN_OFFSETS[i];

            const location = {
                x: player.location.x + offset.x,
                y: player.location.y + 1,
                z: player.location.z + offset.z
            };

            const summonTypeId = getRubySummonType(
                enemy.typeId
            );

            summon = player.dimension.spawnEntity(
                summonTypeId,
                location
            );

            prepareSummon(summon, enemy);

        } catch (error) {
            if (summon) {
                try {
                    summon.remove();
                } catch {
                    // Evitar duplicados si falla la preparación.
                }
            }

            remaining.push(enemy);

            console.warn(
                `[Orespawn] No se pudo preparar ${enemy.typeId}: ${error}`
            );

            continue;
        }

        // Guardamos el historial restante antes
        // de considerar consumida la invocación.

        const nextRemaining = [
            ...remaining,
            ...history.slice(i + 1)
        ];

        const saved = updateRubyKillHistory(
            player,
            nextRemaining
        );

        if (!saved) {
            try {
                summon.remove();
            } catch {
                // Se conserva el registro si falla el guardado.
            }

            remaining.push(enemy);
            continue;
        }

        spawnedCount++;
    }

    if (spawnedCount > 0) {
        player.sendMessage(
            `§c§lRESURRECCIÓN CARMESÍ §r§7: ${spawnedCount} criatura(s) invocada(s).`
        );
    }

    if (remaining.length > 0) {
        player.sendMessage(
            `§eQuedan ${remaining.length} víctima(s) en tu memoria.`
        );
    }

    if (spawnedCount === 0) {
        player.sendMessage(
            "§cNo se pudo completar ninguna invocación."
        );
    }
}
