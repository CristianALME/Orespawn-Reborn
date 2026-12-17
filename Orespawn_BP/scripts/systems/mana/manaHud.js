// UBICACIÓN EXACTA: Orespawn_BP/scripts/systems/mana/manaHud.js
// Va DENTRO de la carpeta mana/, junto a manaCore.js y manaRegeneration.js.
// NO va en scripts/systems/manaHud.js: ahí el import "./manaCore.js"
// no encuentra el módulo y tsc marca error en la línea 2.
import { world, system } from "@minecraft/server";
import { getMana, getMaxMana, isManaEnabled } from "./manaCore.js";

// HUD de maná (Fase 3 RPG).
// Canal script -> JSON UI: marcador codificado en el actionbar.
// JSON UI no puede leer dynamic properties; hud_screen.json intercepta
// $actionbar_text, oculta el texto vanilla cuando lleva el marcador y
// enciende cada barrita según los tokens presentes:
//   ;Ci; = la barrita i existe (capacidad), ;Fi; = llena, ;Hi; = medio vacía.
// Sin token F/H pero con C = vacía. En Creativo se envía un actionbar
// vacío una sola vez para ocultar el panel y luego se deja de enviar.
//
// OJO: el actionbar queda reservado para este marcador mientras el HUD
// esté activo; otro mensaje de actionbar se verá, pero el siguiente
// refresco (1 s) lo reemplazará por el marcador.

const MARKER = "ORESPAWN_MANA;";
const MAX_SEGMENTS = 30; // 3 filas de 10 = nivel Maná 20 (300 de maná)
const REFRESH_TICKS = 20;

const lastSent = new Map();

function buildMarker(player) {
    const current = getMana(player);
    const max = getMaxMana(player);
    const segments = Math.min(MAX_SEGMENTS, Math.floor(max / 10));

    let text = MARKER;
    for (let i = 0; i < segments; i++) {
        text += `;C${i};`;
        const inSegment = current - i * 10;
        if (inSegment >= 10) {
            text += `;F${i};`;
        } else if (inSegment >= 5) {
            text += `;H${i};`;
        }
    }
    return text;
}

export function initializeManaHud() {
    system.runInterval(() => {
        for (const player of world.getAllPlayers()) {
            try {
                if (!isManaEnabled(player)) {
                    // Creativo: reemplazar el marcador por un texto sin
                    // marcador en cada refresco. Un actionbar vacio no crea
                    // control nuevo en la factory y el panel anterior se
                    // quedaba visible; "§r " si lo reemplaza y oculta la barra.
                    player.onScreenDisplay.setActionBar(MARKER); // sin segmentos: panel oculto y sin fondo vanilla
                    lastSent.set(player.id, "");
                    continue;
                }

                const marker = buildMarker(player);
                // Reenviar siempre: mantiene vivo el control de la factory
                // y recupera el HUD si otro sistema usó el actionbar.
                player.onScreenDisplay.setActionBar(marker);
                lastSent.set(player.id, marker);
            } catch (error) {
                console.warn(
                    `[Orespawn Reborn] Error actualizando HUD de maná: ${error}`
                );
            }
        }
    }, REFRESH_TICKS);

    console.warn("[Orespawn Reborn] HUD de maná inicializado.");
}
