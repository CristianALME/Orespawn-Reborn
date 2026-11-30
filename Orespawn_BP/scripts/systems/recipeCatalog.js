import { ActionFormData } from "@minecraft/server-ui";
import { getAllProcesses } from "./processing.js";
import { openProcessCatalogEntry } from "./processingStations.js";

export function showRecipeCatalog(player) {
    const processes = getAllProcesses();
    const form = new ActionFormData()
        .title("§6§lPROCESOS Y RECETAS")
        .body(
            processes.length
                ? "§7Consulta los procesos disponibles y abre la estación correspondiente."
                : "§cNo hay procesos registrados."
        );

    for (const process of processes) {
        form.button(
            `§f${process.name}\n§7${process.station} · nivel ${process.minPlayerLevel}`
        );
    }

    form.button("§cCerrar");

    form.show(player).then(response => {
        if (response.canceled || response.selection === undefined) return;

        if (response.selection < processes.length) {
            openProcessCatalogEntry(player, processes[response.selection]);
        }
    }).catch(error => {
        console.warn(`[Orespawn Reborn] Error del catálogo de procesos: ${error}`);
    });
}
