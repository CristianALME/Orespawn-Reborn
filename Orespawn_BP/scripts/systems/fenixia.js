import { world } from "@minecraft/server";

const SANCTUARY_ID = "orespawn:fenixia_sanctuary";
const SIGIL_ID = "orespawn:fenixia_summoning_sigil";
const FENIXIA_ID = "orespawn:fenixia";

export function initializeFenixia() {
    world.afterEvents.entityHealthChanged.subscribe((event) => {
        const entity = event.entity;
        if (entity.typeId !== FENIXIA_ID || event.newValue > 600 || entity.hasTag("orespawn:fenixia_phase_two")) return;
        try {
            entity.addTag("orespawn:fenixia_phase_two");
            entity.triggerEvent("orespawn:enter_phase_two");
        } catch (error) {
            console.warn("[Orespawn Reborn] No se pudo activar la segunda fase de Fénixia: " + error);
        }
    });

    world.afterEvents.playerInteractWithBlock.subscribe((event) => {
        if (!event.isFirstEvent || event.block.typeId !== SANCTUARY_ID) return;
        if (event.beforeItemStack?.typeId !== SIGIL_ID) return;

        const { player, block } = event;
        const dimension = player.dimension;
        const location = { x: block.location.x + 0.5, y: block.location.y + 4, z: block.location.z + 0.5 };
        const existing = dimension.getEntities({ type: FENIXIA_ID });
        if (existing.length > 0) {
            player.sendMessage("Fénixia ya está presente cerca de este santuario.");
            return;
        }

        try {
            dimension.spawnEntity(FENIXIA_ID, location);
            player.sendMessage("El santuario despierta a Fénixia.");
        } catch (error) {
            console.warn("[Orespawn Reborn] No se pudo invocar a Fénixia: " + error);
            player.sendMessage("El santuario no pudo invocar a Fénixia aquí.");
        }
    });
}
