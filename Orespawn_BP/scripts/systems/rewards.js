import { ItemStack, world } from "@minecraft/server";
import { addExperience } from "./progression.js";
import { getBossMaterialDrop } from "./specialMaterialSources.js";

export function rewardXP(player, amount, reason = "Recompensa") {
    if (!player || !Number.isFinite(amount) || amount <= 0) return;

    addExperience(player, amount);
    player.sendMessage(`§a+${amount} XP §7| §f${reason}`);
}

function dropBossMaterial(defeated, player) {
    const source = getBossMaterialDrop(defeated.typeId);
    if (!source) return false;

    try {
        player.dimension.spawnItem(new ItemStack(source.materialId, 1), player.location);
    } catch (error) {
        console.warn(`[Orespawn Reborn] No se pudo soltar ${source.materialId}: ${error}`);
        return false;
    }

    player.sendMessage(`§6[Orespawn] §e${source.name} ha dejado: §f${source.materialId}`);
    return true;
}

export function initializeKillRewards() {
    world.afterEvents.entityDie.subscribe(event => {
        const attacker = event.damageSource.damagingEntity;
        const defeated = event.deadEntity;

        if (!attacker || attacker.typeId !== "minecraft:player") return;
        if (defeated.typeId === "minecraft:player") return;

        const specialDrop = dropBossMaterial(defeated, attacker);
        rewardXP(
            attacker,
            specialDrop ? 250 : 25,
            specialDrop ? "Jefe derrotado" : "Criatura derrotada"
        );
    });
}
