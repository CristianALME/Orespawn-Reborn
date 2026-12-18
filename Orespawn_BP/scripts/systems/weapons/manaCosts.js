// =============================================
// COSTE DE MANA DE LAS ACTIVAS DE ESPADA
// =============================================
// Regla aprobada por Cristian (2026-12-17): el coste
// depende del tier (rareza) de la espada.
//   Tier 1 Comun        -> 15
//   Tier 2 Poco comun   -> 20
//   Tier 3 Raro         -> 30
//   Tier 4 Epico        -> 40
//   Tier 5 Legendario   -> 55
//   Tier 6 Mitico       -> 70
// Excepcion: Malaquita cuesta 25 (invoca 2-7 Creakings
// aunque es tier 1). Las pasivas son GRATIS: solo se
// cobra cuando la activa realmente se dispara, nunca
// en enfriamiento ni si la activa falla. En Creativo
// no se gasta mana (lo garantiza consumeMana).
//
// Tooltip: al pasar el raton sobre la espada en el
// inventario se ve el coste como lore del item. Bedrock
// no tiene un componente JSON de lore para items custom,
// asi que el script escribe el lore en las espadas que
// esten en el inventario del jugador (revision 1 vez/s).
// En el menu creativo no aparece hasta tenerla encima.

import { system, world } from "@minecraft/server";
import {
    consumeMana,
    getMana,
    isManaEnabled,
    restoreMana
} from "../mana/manaCore.js";

// Coste por espada (las 15 de material). Las que aun no
// tienen activa quedan con su coste ya definido para
// cuando se implemente; no se les pone tooltip todavia
// para no prometer una activa que no existe.
export const SWORD_MANA_COSTS = {
    // Tier 1 - Comun (15)
    "orespawn:rose_quartz_sword": 15,
    "orespawn:fluorite_sword": 15,
    "orespawn:malachite_sword": 25, // excepcion aprobada
    // Tier 2 - Poco comun (20)
    "orespawn:jade_sword": 20,
    "orespawn:topaz_sword": 20,
    "orespawn:mithril_sword": 20,
    // Tier 3 - Raro (30)
    "orespawn:sapphire_sword": 30,
    "orespawn:ruby_sword": 30,
    "orespawn:aquamarine_sword": 10, // excepcion Cristian: 10 por estalactita
    // Tier 4 - Epico (40)
    "orespawn:alexandrite_sword": 40,
    "orespawn:black_opal_sword": 40,
    "orespawn:adamantium_sword": 40,
    // Tier 5 - Legendario (55)
    "orespawn:vibranium_sword": 55,
    "orespawn:void_sword": 55,
    // Tier 6 - Mitico (70)
    "orespawn:chaos_sword": 70
};

// Espadas con activa ya implementada: nombre y
// enfriamiento para el tooltip.
const ACTIVE_SWORDS = {
    "orespawn:rose_quartz_sword": {
        activeName: "Nube Rosa (vida)",
        cooldownText: "45 s"
    },
    "orespawn:fluorite_sword": {
        activeName: "Nube Toxica",
        cooldownText: "20 s"
    },
    "orespawn:malachite_sword": {
        activeName: "Llamado de la Jungla",
        cooldownText: "45 s"
    },
    "orespawn:topaz_sword": {
        activeName: "Trueno Celestial",
        cooldownText: "10 s"
    },
    "orespawn:sapphire_sword": {
        activeName: "Dominio Glacial",
        cooldownText: "20 s"
    },
    "orespawn:ruby_sword": {
        activeName: "Resurreccion Carmesi",
        cooldownText: "20 s"
    },
    "orespawn:black_opal_sword": {
        activeName: "3 guerreros de Opalo",
        cooldownText: "45 s"
    },
    "orespawn:aquamarine_sword": {
        activeName: "Estalactita de hielo",
        cooldownText: "5 s"
    },
    "orespawn:jade_sword": {
        activeName: "Tornado (viento)",
        cooldownText: "20 s"
    },
    "orespawn:adamantium_sword": {
        activeName: "Nube Azul (mana)",
        cooldownText: "45 s"
    },
    "orespawn:void_sword": {
        activeName: "Circulo del Vacio",
        cooldownText: "40 s"
    },
    "orespawn:vibranium_sword": {
        activeName: "Descarga cinetica",
        cooldownText: "30 s"
    },
    "orespawn:alexandrite_sword": {
        activeName: "Salto Camaleon (teleport 150)",
        cooldownText: "15 s"
    },
    "orespawn:mithril_sword": {
        activeName: "Explosion (3 TNT)",
        cooldownText: "25 s"
    },
    "orespawn:chaos_sword": {
        activeName: "Camino de la Destruccion",
        cooldownText: "30 s"
    }
};

export function getSwordManaCost(swordId) {
    return SWORD_MANA_COSTS[swordId] ?? 0;
}

// ¿Alcanza el mana? Si no, avisa y devuelve false.
// No cobra nada: sirve para comprobar ANTES de disparar
// activas que pueden fallar (invocaciones, rayo...).
export function hasEnoughSwordMana(player, swordId, activeName) {
    if (!isManaEnabled(player)) return true;

    const cost = getSwordManaCost(swordId);

    if (getMana(player) >= cost) return true;

    player.sendMessage(
        `§bMana insuficiente: ${activeName} cuesta ${cost} de mana ` +
        `(tienes ${Math.floor(getMana(player))}).`
    );

    return false;
}

// Cobra el coste. Llamar solo cuando la activa ya se
// disparo (o es seguro que se dispara).
export function spendSwordMana(player, swordId) {
    return consumeMana(player, getSwordManaCost(swordId));
}

// Comprobar + cobrar en un paso, para activas que
// siempre se disparan al usarlas.
export function trySpendSwordMana(player, swordId, activeName) {
    if (!hasEnoughSwordMana(player, swordId, activeName)) {
        return false;
    }

    return spendSwordMana(player, swordId);
}

// Devuelve el coste si algo salio mal despues de cobrar.
export function refundSwordMana(player, swordId) {
    if (!isManaEnabled(player)) return;

    restoreMana(player, getSwordManaCost(swordId));
}

// =============================================
// TOOLTIP (LORE) EN EL INVENTARIO
// =============================================

function tooltipLines(swordId) {
    const info = ACTIVE_SWORDS[swordId];
    const cost = getSwordManaCost(swordId);

    return [
        `§7Activa: §f${info.activeName}`,
        `§bCoste: §f${cost} de mana`,
        `§7Enfriamiento: §f${info.cooldownText}`
    ];
}

function refreshPlayerTooltips(player) {
    const inventory = player.getComponent("minecraft:inventory");
    const container = inventory?.container;

    if (!container) return;

    for (let slot = 0; slot < container.size; slot++) {
        const item = container.getItem(slot);

        if (!item || !ACTIVE_SWORDS[item.typeId]) continue;

        const wanted = tooltipLines(item.typeId);
        const current = item.getLore();

        const same =
            current.length === wanted.length &&
            current.every((line, index) => line === wanted[index]);

        if (same) continue;

        item.setLore(wanted);
        container.setItem(slot, item);
    }
}

let tooltipsInitialized = false;

export function initializeSwordManaTooltips() {
    if (tooltipsInitialized) return;
    tooltipsInitialized = true;

    system.runInterval(() => {
        for (const player of world.getPlayers()) {
            try {
                refreshPlayerTooltips(player);
            } catch {
                // Jugador saliendo o inventario no listo:
                // se reintenta en la siguiente revision.
            }
        }
    }, 20);

    console.warn(
        "[Orespawn] Coste de mana de espadas activo: " +
        "tier 15/20/30/40/55/70, Malaquita 25, " +
        "tooltip de coste en el inventario."
    );
}
