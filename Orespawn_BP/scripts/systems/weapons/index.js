import { system } from "@minecraft/server";

import { registerRubySwordAbilities } from "./rubySword.js";
import { registerSapphireSwordAbilities } from "./sapphireSword.js";
import { registerTopazSwordAbilities } from "./topazSword.js";
import { registerFluoriteSwordAbilities } from "./fluoriteSword.js";

export function initializeSwordAbilities() {
    system.beforeEvents.startup.subscribe((event) => {
        const registry = event.itemComponentRegistry;

        registerRubySwordAbilities(registry);
        registerSapphireSwordAbilities(registry);
        registerTopazSwordAbilities(registry);
        registerFluoriteSwordAbilities(registry);

        console.warn(
            "[Orespawn] Sistema modular de espadas inicializado."
        );
    });
}