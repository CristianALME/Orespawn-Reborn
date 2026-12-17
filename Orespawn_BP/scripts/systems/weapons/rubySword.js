import { system } from "@minecraft/server";
import { resurrectRubyEnemies } from "../rubyResurrection.js";
import { getRubyKillHistory } from "../rubyKillHistory.js";
import { trySpendSwordMana } from "./manaCosts.js";

const RUBY_BLEED = {
    chance: 0.20,
    damage: 1,
    interval: 20,
    duration: 4
};

const RUBY_COOLDOWN = 400;

const activeBleeds = new Map();
const rubyCooldowns = new Map();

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
            console.warn(`[Orespawn] Error en partículas Ruby: ${error}`);
        }
    }
}

function applyRubyBleed(event) {
    const attacker = event.attackingEntity;
    const target = event.hitEntity;

    if (!attacker || attacker.typeId !== "minecraft:player") return;
    if (!target || !target.isValid) return;
    if (target.typeId === "minecraft:player") return;
    if (event.hadEffect === false) return;

    if (Math.random() >= RUBY_BLEED.chance) return;
    if (activeBleeds.has(target.id)) return;

    attacker.sendMessage(
        "§c¡HEMORRAGIA! §7Ruby ha provocado sangrado."
    );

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

function handleRubyUse(event) {
    const player = event.source;

    if (!player || player.typeId !== "minecraft:player") return;

    const now = system.currentTick;
    const readyAt = rubyCooldowns.get(player.id) ?? 0;

    if (now < readyAt) {
        const remaining = Math.ceil((readyAt - now) / 20);

        player.sendMessage(
            `§cResurrección Carmesí estará lista en ${remaining} segundos.`
        );

        return;
    }

    // Sin victimas no hay disparo: ni mana ni enfriamiento.
    if (getRubyKillHistory(player).length === 0) {
        player.sendMessage(
            "§cRuby no recuerda ninguna víctima."
        );
        return;
    }

    if (!trySpendSwordMana(
        player,
        "orespawn:ruby_sword",
        "Resurrección Carmesí"
    )) return;

    rubyCooldowns.set(player.id, now + RUBY_COOLDOWN);

    resurrectRubyEnemies(player);

    player.sendMessage("§c¡Resurrección Carmesí activada!");
}

export function registerRubySwordAbilities(registry) {
    registry.registerCustomComponent(
        "orespawn:ruby_sword_abilities",
        {
            onUse: handleRubyUse,
            onHitEntity: applyRubyBleed
        }
    );

    console.warn("[Orespawn] Habilidades de Ruby registradas.");
}