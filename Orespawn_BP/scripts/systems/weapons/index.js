import { system } from "@minecraft/server";

import { registerRubySwordAbilities } from "./rubySword.js";
import { registerSapphireSwordAbilities } from "./sapphireSword.js";
import { registerTopazSwordAbilities } from "./topazSword.js";
import { registerFluoriteSwordAbilities } from "./fluoriteSword.js";
import { registerMalachiteSwordAbilities } from "./malachiteSword.js";
import { registerChaosSwordAbilities } from "./chaosSword.js";
import { registerBlackOpalSwordAbilities } from "./blackOpalSword.js";

export function initializeSwordAbilities() {
    system.beforeEvents.startup.subscribe((event) => {
        const registry = event.itemComponentRegistry;

        registerRubySwordAbilities(registry);
        registerSapphireSwordAbilities(registry);
        registerTopazSwordAbilities(registry);
        registerFluoriteSwordAbilities(registry);
        registerMalachiteSwordAbilities(registry);
        registerChaosSwordAbilities(registry);
        registerBlackOpalSwordAbilities(registry);
        console.warn(
            "[Orespawn] Sistema modular de espadas inicializado."
        );
    });
}