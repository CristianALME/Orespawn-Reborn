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

                    const params = componentParameters?.params;

                    const stationValue =
                        params &&
                        typeof params === "object" &&
                        "station" in params
                            ? params.station
                            : undefined;

                    const stationId =
                        typeof stationValue === "string" &&
                        Object.prototype.hasOwnProperty.call(STATIONS, stationValue)
                            ? stationValue
                            : undefined;

                    const stationName = stationId
                        ? STATIONS[stationId]
                        : undefined;

                    if (!stationName) {
                        console.warn(
                            `[Orespawn Reborn] Estación no registrada: ${stationValue}`
                        );
                        return;
                    }

                    system.run(() => openProcessingStation(player, stationName));
                }
            }
        );
    });
}