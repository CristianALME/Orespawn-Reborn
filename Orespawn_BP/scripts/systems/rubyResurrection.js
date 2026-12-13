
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

// Solo se resucitan las criaturas que ya tienen una variante
// Ruby probada en juego. El Warden es la excepcion de jefe que
// pidio el usuario: resucita como Ruby Warden durante 30 s,
// con sus estadisticas intactas (ver README de la entrega).
const RUBY_CUSTOM_VARIANTS = {
    "minecraft:zombie": "orespawn:ruby_zombie",
    "minecraft:creeper": "orespawn:ruby_creeper",
    "minecraft:skeleton": "orespawn:ruby_esqueleto",
    // Sub-ramas del Esqueleto: entidad separada por
    // sub-variante, gear separado (piloto 2026-12-12 y
    // cierre Bogged/Parched 2026-12-13).
    "minecraft:stray": "orespawn:ruby_stray",
    "minecraft:bogged": "orespawn:ruby_bogged",
    "minecraft:parched": "orespawn:ruby_parched",
    "minecraft:wither_skeleton": "orespawn:ruby_esqueleto_wither",
    // Abeja, Warden y Enderman Ruby ya funcionan en juego y se
    // conservan tal cual (revision 2026-12-12).
    "minecraft:bee": "orespawn:ruby_bee",
    "minecraft:warden": "orespawn:ruby_warden",
    "minecraft:enderman": "orespawn:ruby_enderman",
    // Mobs nuevos desde cero (2026-12-12), familia ruby_mobs.
    "minecraft:piglin_brute": "orespawn:ruby_bruto",
    "minecraft:spider": "orespawn:ruby_arana",
    "minecraft:cave_spider": "orespawn:ruby_arana_cueva",
    "minecraft:piglin": "orespawn:ruby_piglin",
    "minecraft:pillager": "orespawn:ruby_saqueador",
    "minecraft:vindicator": "orespawn:ruby_vindicador",
    "minecraft:endermite": "orespawn:ruby_endermite",
    "minecraft:silverfish": "orespawn:ruby_pececillo_plata",
    "minecraft:ghast": "orespawn:ruby_ghast",
    "minecraft:shulker": "orespawn:ruby_shulker",
    "minecraft:blaze": "orespawn:ruby_blaze",
    "minecraft:witch": "orespawn:ruby_bruja",
    "minecraft:guardian": "orespawn:ruby_guardian",
    "minecraft:elder_guardian": "orespawn:ruby_guardian_anciano",
    "minecraft:phantom": "orespawn:ruby_fantasma",
    "minecraft:vex": "orespawn:ruby_vex",
    "minecraft:breeze": "orespawn:ruby_breeze",
    "minecraft:evocation_illager": "orespawn:ruby_evocador",
    "minecraft:hoglin": "orespawn:ruby_hoglin",
    "minecraft:ravager": "orespawn:ruby_devastador",
    "minecraft:creaking": "orespawn:ruby_creaking",
    "minecraft:slime": "orespawn:ruby_slime",
    "minecraft:magma_cube": "orespawn:ruby_cubo_magma",
    // Golem de Hierro Ruby (2026-12-12): neutral vanilla con
    // variante Ruby propia, ya no resucita como vanilla.
    "minecraft:iron_golem": "orespawn:ruby_golem_hierro",
    // Rama Zombie de sub-ramas (2026-12-12): entidad separada
    // por sub-variante, gear separado en el Ahogado. El aldeano
    // vanilla puede morir como zombie_villager o como
    // zombie_villager_v2 segun la version; ambas claves apuntan
    // a la misma variante Ruby (35 variantes, 36 claves).
    "minecraft:zombie_villager": "orespawn:ruby_zombie_aldeano",
    "minecraft:zombie_villager_v2": "orespawn:ruby_zombie_aldeano",
    "minecraft:husk": "orespawn:ruby_husk",
    "minecraft:drowned": "orespawn:ruby_ahogado",
    // Cierre de sub-ramas (2026-12-13): Piglin zombificado
    // (neutral vanilla, entra por SPECIAL_ALLOWED) y Zoglin
    // (rama Hoglin). Total: 39 variantes, 40 claves.
    "minecraft:zombie_pigman": "orespawn:ruby_piglin_zombi",
    "minecraft:zoglin": "orespawn:ruby_zoglin"
};

function getRubySummonType(originalTypeId) {
    // Sin variante Ruby probada NO se resucita el vanilla:
    // un hostil vanilla atacaria al jugador. Se devuelve null
    // y ese snapshot se salta y se descarta al invocar (ver
    // resurrectRubyEnemies), para que no bloquee el historial.
    return RUBY_CUSTOM_VARIANTS[originalTypeId] ?? null;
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
    let discardedCount = 0;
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

            if (!summonTypeId) {
                // Sin variante Ruby: se salta y se descarta este
                // snapshot. Nunca se invoca el vanilla hostil y
                // no se conserva, para que no ocupe para siempre
                // uno de los 3 huecos del historial. El resto de
                // snapshots se sigue procesando igual.
                discardedCount++;

                console.warn(
                    `[Orespawn] ${enemy.typeId} no tiene variante Ruby; no se resucita.`
                );

                continue;
            }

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

    // Los snapshots descartados por no tener variante Ruby
    // tienen que salir tambien del historial guardado, no solo
    // de esta invocacion.
    if (discardedCount > 0) {
        const saved = updateRubyKillHistory(
            player,
            remaining
        );

        if (!saved) {
            console.warn(
                "[Orespawn] No se pudo actualizar el historial tras descartar victimas sin variante Ruby."
            );
        }
    }

    if (spawnedCount > 0) {
        player.sendMessage(
            `§c§lRESURRECCIÓN CARMESÍ §r§7: ${spawnedCount} criatura(s) invocada(s).`
        );
    }

    if (discardedCount > 0) {
        player.sendMessage(
            `§e${discardedCount} víctima(s) sin variante Ruby no se resucitaron.`
        );
    }

    if (remaining.length > 0) {
        player.sendMessage(
            `§eQuedan ${remaining.length} víctima(s) en tu memoria.`
        );
    }

    if (spawnedCount === 0 && remaining.length > 0) {
        player.sendMessage(
            "§cNo se pudo completar ninguna invocación."
        );
    }
}
