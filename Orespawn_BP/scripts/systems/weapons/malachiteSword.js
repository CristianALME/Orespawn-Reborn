import { system } from "@minecraft/server";
import { getEntityRelation } from "../entityRelations.js";
import {
    hasEnoughSwordMana,
    spendSwordMana
} from "./manaCosts.js";

const MALACHITE = {
    passiveChance: 0.25,
    stunDuration: 40,

    summonMin: 2,
    summonMax: 7,
    summonLifetime: 600,
    summonCooldown: 900,

    particleInterval: 5
};

const playerCooldowns = new Map();
const stunnedEntities = new Map();
const summonedCreakings = new Map();

let controllerId;

function isValidEnemy(entity) {
    if (!entity || !entity.isValid) return false;

    const relation = getEntityRelation(entity);

    return relation === "hostile" || relation === "boss";
}

function spawnGreenParticles(dimension, location, amount = 5) {
    for (let i = 0; i < amount; i++) {
        const position = {
            x: location.x + (Math.random() - 0.5) * 0.9,
            y: location.y + Math.random() * 1.8,
            z: location.z + (Math.random() - 0.5) * 0.9
        };

        try {
            dimension.spawnParticle(
                "minecraft:happy_villager_particle",
                position
            );
        } catch {}
    }
}

// PASIVA: GOLPE ATURDIDOR
function applyStun(target) {
    if (!target?.isValid) return;

    try {
        target.addEffect("slowness", MALACHITE.stunDuration, {
            amplifier: 255,
            showParticles: false
        });

        target.addEffect("weakness", MALACHITE.stunDuration, {
            amplifier: 255,
            showParticles: false
        });

        stunnedEntities.set(target.id, {
            entity: target,
            dimension: target.dimension,
            remaining: MALACHITE.stunDuration
        });

        startController();

    } catch (error) {
        console.warn(`[Orespawn Malachite] Error de aturdimiento: ${error}`);
    }
}

function handleMalachiteHit(event) {
    const attacker = event.attackingEntity;
    const target = event.hitEntity;

    if (!attacker || attacker.typeId !== "minecraft:player") return;
    if (!isValidEnemy(target)) return;
    if (event.hadEffect === false) return;

    if (Math.random() >= MALACHITE.passiveChance) return;

    applyStun(target);
}

// GENERAR POSICIÓN DE INVOCACIÓN
function getSummonPosition(player, index) {
    const angle = (Math.PI * 2 * index) / 7
        + Math.random() * 0.5;

    const distance = 2.5 + Math.random() * 2;

    return {
        x: player.location.x + Math.cos(angle) * distance,
        y: player.location.y,
        z: player.location.z + Math.sin(angle) * distance
    };
}

// INVOCAR UN CREAKING RUBY
function summonRubyCreaking(player, index) {
    try {
        const position = getSummonPosition(player, index);

        const creaking = player.dimension.spawnEntity(
            "orespawn:malachite_creaking",
            position
        );

        if (!creaking || !creaking.isValid) return false;

        creaking.nameTag = "§aInvocación";

        summonedCreakings.set(creaking.id, {
            entity: creaking,
            dimension: player.dimension,
            remaining: MALACHITE.summonLifetime
        });

        spawnGreenParticles(
            player.dimension,
            creaking.location,
            12
        );

        return true;

    } catch (error) {
        console.warn(
            `[Orespawn Malachite] Error invocando Creaking: ${error}`
        );

        return false;
    }
}

// ACTIVA: LLAMADO DE LA JUNGLA
function handleMalachiteUse(event) {
    const player = event.source;

    if (!player || player.typeId !== "minecraft:player") return;

    const now = system.currentTick;
    const readyAt = playerCooldowns.get(player.id) ?? 0;

    if (now < readyAt) {
        const remaining = Math.ceil((readyAt - now) / 20);

        player.sendMessage(
            `§aLlamado de la Jungla estará listo en ${remaining} segundos.`
        );

        return;
    }

    if (!hasEnoughSwordMana(
        player,
        "orespawn:malachite_sword",
        "Llamado de la Jungla"
    )) return;

    const amount = Math.floor(
        Math.random() *
        (MALACHITE.summonMax - MALACHITE.summonMin + 1)
    ) + MALACHITE.summonMin;

    let summoned = 0;

    for (let i = 0; i < amount; i++) {
        if (summonRubyCreaking(player, i)) {
            summoned++;
        }
    }

    if (summoned === 0) {
        player.sendMessage(
            "§cLa jungla no ha respondido. Inténtalo de nuevo."
        );

        return;
    }

    // Al menos un Creaking invocado: ahora si se cobra.
    spendSwordMana(player, "orespawn:malachite_sword");

    playerCooldowns.set(
        player.id,
        now + MALACHITE.summonCooldown
    );

    player.sendMessage(
        `§2🌳 ¡LLAMADO DE LA JUNGLA! §a(${summoned} invocaciones)`
    );

    startController();
}

// CONTROLADOR DE EFECTOS Y DURACIÓN
function startController() {
    if (controllerId !== undefined) return;

    controllerId = system.runInterval(() => {

        // CONTROLAR ATURDIMIENTOS
        for (const [id, stun] of stunnedEntities) {
            if (!stun.entity.isValid) {
                stunnedEntities.delete(id);
                continue;
            }

            stun.remaining -= MALACHITE.particleInterval;

            if (stun.remaining <= 0) {
                stunnedEntities.delete(id);
                continue;
            }

            spawnGreenParticles(
                stun.dimension,
                stun.entity.location,
                4
            );
        }

        // CONTROLAR CREAKINGS INVOCADOS
        for (const [id, summon] of summonedCreakings) {
            if (!summon.entity.isValid) {
                summonedCreakings.delete(id);
                continue;
            }

            summon.remaining -= MALACHITE.particleInterval;

            if (summon.remaining <= 0) {
                try {
                    summon.entity.remove();
                } catch {}

                summonedCreakings.delete(id);
                continue;
            }

            spawnGreenParticles(
                summon.dimension,
                summon.entity.location,
                5
            );
        }

        // DETENER CONTROLADOR CUANDO NO HAYA NADA ACTIVO
        if (
            stunnedEntities.size === 0 &&
            summonedCreakings.size === 0
        ) {
            system.clearRun(controllerId);
            controllerId = undefined;
        }

    }, MALACHITE.particleInterval);
}

// REGISTRO
export function registerMalachiteSwordAbilities(registry) {
    registry.registerCustomComponent(
        "orespawn:malachite_sword_abilities",
        {
            onUse: handleMalachiteUse,
            onHitEntity: handleMalachiteHit
        }
    );

    console.warn(
        "[Orespawn] Habilidades de Malaquita registradas."
    );
}