import { world, system } from "@minecraft/server";

const BASE_MANA = 100;
const MANA_PER_LEVEL = 10;

const MANA_PROPERTY = "or_mana_current";
const LEVEL_PROPERTY = "or_mana";

export function isManaEnabled(player) {
    try {
        return String(player.getGameMode()).toLowerCase() !== "creative";
    } catch {
        return true;
    }
}

export function getMaxMana(player) {
    const level = Math.max(
        0,
        Number(player.getDynamicProperty(LEVEL_PROPERTY) ?? 0)
    );

    return BASE_MANA + level * MANA_PER_LEVEL;
}

export function getMana(player) {
    const current = Number(
        player.getDynamicProperty(MANA_PROPERTY) ?? getMaxMana(player)
    );

    return Math.max(0, Math.min(current, getMaxMana(player)));
}

export function setMana(player, amount) {
    const value = Math.max(
        0,
        Math.min(Number(amount) || 0, getMaxMana(player))
    );

    player.setDynamicProperty(MANA_PROPERTY, value);

    return value;
}

export function consumeMana(player, amount) {
    // En Creativo las habilidades no tienen coste de maná.
    if (!isManaEnabled(player)) {
        return true;
    }

    const cost = Math.max(0, Number(amount) || 0);
    const current = getMana(player);

    if (current < cost) {
        return false;
    }

    setMana(player, current - cost);

    return true;
}

export function restoreMana(player, amount) {
    // En Creativo no se regenera ni se recupera maná.
    if (!isManaEnabled(player)) {
        return getMana(player);
    }

    const recovery = Math.max(0, Number(amount) || 0);

    return setMana(player, getMana(player) + recovery);
}

export function initializeManaCore() {
    world.afterEvents.playerSpawn.subscribe(event => {
        const player = event.player;

        system.run(() => {
            try {
                if (player.getDynamicProperty(LEVEL_PROPERTY) === undefined) {
                    player.setDynamicProperty(LEVEL_PROPERTY, 0);
                }

                const current = player.getDynamicProperty(MANA_PROPERTY);

                // Jugador nuevo: maná al máximo.
                // Jugador que reaparece tras morir: maná al máximo.
                // Jugador que vuelve a entrar: conserva su maná.
                if (current === undefined || !event.initialSpawn) {
                    setMana(player, getMaxMana(player));
                }
            } catch (error) {
                console.warn(
                    `[Orespawn Reborn] Error inicializando maná: ${error}`
                );
            }
        });
    });

    console.warn("[Orespawn Reborn] Núcleo de maná inicializado.");
}