import { world, system } from "@minecraft/server";
import {
    getMana,
    getMaxMana,
    restoreMana,
    isManaEnabled
} from "./manaCore.js";

const REGENERATION_INTERVAL = 20;
const REGENERATION_AMOUNT = 1;

export function initializeManaRegeneration() {
    system.runInterval(() => {
        for (const player of world.getPlayers()) {
            try {
                // Creativo: no regenera maná.
                if (!isManaEnabled(player)) {
                    continue;
                }

                const currentMana = getMana(player);
                const maximumMana = getMaxMana(player);

                if (currentMana >= maximumMana) {
                    continue;
                }

                restoreMana(player, REGENERATION_AMOUNT);
            } catch (error) {
                console.warn(
                    `[Orespawn Reborn] Error regenerando maná: ${error}`
                );
            }
        }
    }, REGENERATION_INTERVAL);

    console.warn(
        "[Orespawn Reborn] Regeneración de maná inicializada."
    );
}