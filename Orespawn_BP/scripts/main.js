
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
import { initializeWeaponAbilities } from "./systems/weaponAbilities.js";
import { initializeRubyKillHistory } from "./systems/rubyKillHistory.js";

// ======================================
// MÓDULO 1 - RPG
// ======================================

initializeCore();
initializeProgression();
initializeAttributes();
initializeCombat();
initializeAttributeEffects();
initializeSpecialMaterialSources();
initializeKillRewards();
initializeAdventurerBook();
initializeFenixia();
initializeWeaponAbilities();
initializeRubyKillHistory();

// ======================================
// MÓDULO 2 - FABRICACIÓN Y MATERIALES
// ======================================

initializeMaterialCatalog();
initializeCustomMaterialCatalog();
initializeProcessingCatalog();

initializeProduction();
initializeCraftingStations();
initializeAlloyCatalog();

console.warn(
    "[Orespawn Reborn] Todos los módulos han sido inicializados."
);
