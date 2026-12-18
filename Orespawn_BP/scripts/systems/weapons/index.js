import { system } from "@minecraft/server";

import { registerRubySwordAbilities } from "./rubySword.js";
import { registerSapphireSwordAbilities } from "./sapphireSword.js";
import { registerTopazSwordAbilities } from "./topazSword.js";
import { registerFluoriteSwordAbilities } from "./fluoriteSword.js";
import { registerMalachiteSwordAbilities } from "./malachiteSword.js";
import { registerChaosSwordAbilities } from "./chaosSword.js";
import { registerBlackOpalSwordAbilities } from "./blackOpalSword.js";
import { registerRoseQuartzSwordAbilities } from "./roseQuartzSword.js";
import { registerAquamarineSwordAbilities } from "./aquamarineSword.js";
import { registerJadeSwordAbilities } from "./jadeSword.js";
import { registerAdamantiumSwordAbilities } from "./adamantiumSword.js";
import { registerVoidSwordAbilities } from "./voidSword.js";
import { registerVibraniumSwordAbilities } from "./vibraniumSword.js";
import { registerAlexandriteSwordAbilities } from "./alexandriteSword.js";
import { registerMithrilSwordAbilities } from "./mithrilSword.js";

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
        registerRoseQuartzSwordAbilities(registry);
        registerAquamarineSwordAbilities(registry);
        registerJadeSwordAbilities(registry);
        registerAdamantiumSwordAbilities(registry);
        registerVoidSwordAbilities(registry);
        registerVibraniumSwordAbilities(registry);
        registerAlexandriteSwordAbilities(registry);
        registerMithrilSwordAbilities(registry);

        console.warn(
            "[Orespawn] Sistema modular de espadas inicializado."
        );
    });
}