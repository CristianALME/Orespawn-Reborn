import { system } from "@minecraft/server";
import { openProcessingStation } from "./processingStations.js";

const STATIONS = {
    general_forge: "Forja general",
    weaponsmith_table: "Mesa de armero",
    armor_station: "Mesa de armaduras",
    arcane_altar: "Altar arcano"
};

export function initializeCraftingStations() {
    system.beforeEvents.startup.subscribe(event => {
        event.blockComponentRegistry.registerCustomComponent(
            "orespawn:open_station",
            {
                onPlayerInteract: (interaction, componentParameters) => {
                    const player = interaction.player;
                    if (!player) return;

                    const stationId = componentParameters?.params?.station;
                    const stationName = STATIONS[stationId];

                    if (!stationName) {
                        console.warn(
                            `[Orespawn Reborn] Estación no registrada: ${stationId}`
                        );
                        return;
                    }

                    system.run(() => openProcessingStation(player, stationName));
                }
            }
        );
    });
}
