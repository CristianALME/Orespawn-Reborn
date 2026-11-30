import { ActionFormData } from "@minecraft/server-ui";
import {
    getAllProcesses,
    getProcessesByStation,
    getProcessingStatus
} from "./processing.js";
import {
    startProduction,
    getProductionStatus,
    cancelProduction
} from "./production.js";

function getPlayerLevel(player) {
    const level = player.getDynamicProperty("or_level") ?? 1;
    return Number.isInteger(level) && level >= 1 ? level : 1;
}

function readableId(id) {
    return id.replace(/^.*:/, "").replaceAll("_", " ");
}

function showProductionStatus(player, stationName) {
    const status = getProductionStatus(player);
    let body;

    if (!status) {
        body = "§7No tienes ningún proceso activo.";
    } else {
        body =
            `§6Proceso: §f${status.processName}\n` +
            `§6Resultado: §f${readableId(status.output)} ×${status.remainingAmount}\n\n`;

        if (status.state === "running") {
            body += `§eTiempo restante: §f${status.remainingSeconds} s`;
        } else {
            body += "§aProceso completado.\n§7El resultado se entregará cuando haya espacio en el inventario.";
        }
    }

    const form = new ActionFormData()
        .title("§6§lPRODUCCIÓN")
        .body(body);

    if (status?.state === "running") {
        form.button("§bActualizar información");
        form.button("§cCancelar y recuperar ingredientes");
    }

    form.button("§eVolver a la estación");

    form.show(player).then(response => {
        if (response.canceled || response.selection === undefined) return;

        if (status?.state === "running") {
            if (response.selection === 0) {
                showProductionStatus(player, stationName);
                return;
            }

            if (response.selection === 1) {
                cancelProduction(player);
                showProductionStatus(player, stationName);
                return;
            }
        }

        showProcessingStation(player, stationName);
    }).catch(error => {
        console.warn(`[Orespawn Reborn] Error consultando producción: ${error}`);
    });
}

function showProcessDetails(player, process, stationName) {
    const level = getPlayerLevel(player);
    const status = getProcessingStatus(player, process, level);
    const activeJob = getProductionStatus(player);
    const canStart = status.canProcess && !activeJob;

    let body =
        `§6Estación: §f${process.station}\n` +
        `§6Nivel requerido: §f${process.minPlayerLevel} (tú: ${level})\n` +
        `§6Duración: §f${process.durationSeconds} s\n` +
        `§6Resultado: §f${readableId(process.output)} ×${process.outputAmount}\n\n` +
        "§eINGREDIENTES\n\n";

    for (const ingredient of status.ingredients) {
        const ready = ingredient.missing === 0;
        body += `${ready ? "§a✓" : "§c✗"} §f${readableId(ingredient.id)}\n`;
        body += `§7Tienes ${ingredient.owned} / ${ingredient.amount}`;
        if (!ready) body += ` §c(faltan ${ingredient.missing})`;
        body += "\n\n";
    }

    for (const catalyst of status.catalysts) {
        const ready = catalyst.missing === 0;
        body += `${ready ? "§a✓" : "§c✗"} §fCatalizador: ${readableId(catalyst.id)}\n`;
        body += `§7Tienes ${catalyst.owned} / ${catalyst.amount}\n\n`;
    }

    if (activeJob) {
        body += `§cYa tienes activo: ${activeJob.processName}.\n`;
    } else if (!status.hasRequiredLevel) {
        body += `§cNecesitas nivel ${status.requiredLevel}.\n`;
    } else if (!status.canProcess) {
        body += "§cReúne los ingredientes para iniciar.\n";
    }

    body += "\n§7Los ingredientes se consumen al iniciar; los catalizadores se conservan.";

    const form = new ActionFormData()
        .title(`§6${process.name}`)
        .body(body);

    if (canStart) form.button("§aIniciar proceso");
    form.button("§eVolver");

    form.show(player).then(response => {
        if (response.canceled || response.selection === undefined) return;

        if (canStart && response.selection === 0) {
            if (startProduction(player, process.id)) {
                showProductionStatus(player, stationName);
            } else {
                showProcessDetails(player, process, stationName);
            }
            return;
        }

        showProcessingStation(player, stationName);
    }).catch(error => {
        console.warn(`[Orespawn Reborn] Error mostrando proceso: ${error}`);
    });
}

function showProcessingStation(player, stationName) {
    const processes = getProcessesByStation(stationName);
    const activeJob = getProductionStatus(player);
    const level = getPlayerLevel(player);

    let body = `§7Nivel ${level}\n\n`;
    body += processes.length
        ? "Selecciona un proceso para ver requisitos, nivel y duración."
        : "§cNo hay procesos registrados para esta estación.";

    if (activeJob) {
        body += `\n\n§eProceso activo: §f${activeJob.processName}`;
    }

    const form = new ActionFormData()
        .title(`§6§l${stationName.toUpperCase()}`)
        .body(body);

    for (const process of processes) {
        form.button(
            `§f${process.name}\n§7Nivel ${process.minPlayerLevel} · ${process.durationSeconds} s`
        );
    }

    if (activeJob) form.button("§bConsultar producción activa");
    form.button("§cCerrar");

    form.show(player).then(response => {
        if (response.canceled || response.selection === undefined) return;

        if (response.selection < processes.length) {
            showProcessDetails(player, processes[response.selection], stationName);
            return;
        }

        if (activeJob && response.selection === processes.length) {
            showProductionStatus(player, stationName);
        }
    }).catch(error => {
        console.warn(`[Orespawn Reborn] Error abriendo estación: ${error}`);
    });
}

export function openProcessingStation(player, stationName) {
    if (!getAllProcesses().length) {
        player.sendMessage("§cEl catálogo de procesos no está disponible.");
        return;
    }

    showProcessingStation(player, stationName);
}

export function openProcessCatalogEntry(player, process) {
    if (process) showProcessDetails(player, process, process.station);
}
