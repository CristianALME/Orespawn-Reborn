
import { initializeDeveloperCommands } from "./systems/developerCommands.js";
import { initializeCore } from "./systems/core.js";
import { initializeProgression } from "./systems/progression.js";
import { initializeAttributes } from "./systems/attributes.js";
import { initializeAdventurerBook } from "./systems/adventurerBook.js";
import { initializeCombat } from "./systems/combat.js";
import { initializeAttributeEffects } from "./systems/attributeEffects.js";
import { initializeKillRewards } from "./systems/rewards.js";

import { initializeCraftingStations } from "./systems/craftingStations.js";

import { initializeMaterialCatalog } from "./systems/materialCatalog.js";
import { initializeCustomMaterialCatalog } from "./systems/customMaterialCatalog.js";
import { initializeProcessingCatalog } from "./systems/processingCatalog.js";
import { initializeProduction } from "./systems/production.js";

import { initializeSpecialMaterialSources } from "./systems/specialMaterialSources.js";
import { initializeAlloyCatalog } from "./systems/alloyCatalog.js";
import { initializeFenixia } from "./systems/fenixia.js";
import { initializeSwordAbilities } from "./systems/weapons/index.js";
import { initializeRubyKillHistory } from "./systems/rubyKillHistory.js";
import { initializeRubyGuardianBeam } from "./systems/rubyGuardianBeam.js";


import { initializeManaCore } from "./systems/mana/manaCore.js";
import { initializeManaRegeneration } from "./systems/mana/manaRegeneration.js";
import { initializeManaHud } from "./systems/mana/manaHud.js";
import { initializeCrystalDimension } from "./systems/crystalDimension.js";
import { initializeMinotauroRubi } from "./systems/minotauroRubi.js";
import { initializeGargolaLobo } from "./systems/gargolaLobo.js";
import { initializeDarkCorruption } from "./systems/darkCorruption.js";



// ======================================
// MÃ“DULO 1 - RPG
// ======================================

initializeDeveloperCommands();
initializeCore();
initializeProgression();
initializeAttributes();
initializeManaCore();
initializeManaRegeneration();
initializeManaHud();
initializeCombat();
initializeAttributeEffects();
initializeSpecialMaterialSources();
initializeKillRewards();
initializeAdventurerBook();
initializeFenixia();
initializeSwordAbilities();
initializeRubyKillHistory();
initializeRubyGuardianBeam();
initializeCrystalDimension();

// ======================================
// MÃ“DULO 2 - FABRICACIÃ“N Y MATERIALES
// ======================================

initializeMaterialCatalog();
initializeCustomMaterialCatalog();
initializeProcessingCatalog();

initializeProduction();
initializeCraftingStations();
initializeAlloyCatalog();
initializeMinotauroRubi();
initializeGargolaLobo();
initializeDarkCorruption();
console.warn(
    "[Orespawn Reborn] Todos los mÃ³dulos han sido inicializados."
);

