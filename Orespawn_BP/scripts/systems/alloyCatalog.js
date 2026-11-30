
import { registerMaterial } from "./materials.js";

// ==========================================
// ORESPAWN REBORN
// CATÁLOGO DE 7 ALEACIONES
// ==========================================

const ALLOYS = [
    {
        id: "orespawn:reinforced_steel",
        name: "Acero reforzado",
        rarity: "uncommon",
        category: "alloy",
        description: "Aleación equilibrada de hierro y carbono, resistente y fiable.",
        properties: {
            hardness: 7,
            fragility: 2,
            temperature: 7,
            magicalAffinity: 2,
            elementalAffinity: ["earth", "fire"]
        },
        uses: ["weapons", "tools", "reinforced_equipment"],
        sources: ["crafting"],
        processing: "basic"
    },
    {
        id: "orespawn:reinforced_mithril",
        name: "Mithril reforzado",
        rarity: "rare",
        category: "alloy",
        description: "Mithril fortalecido con diamante. Conserva su ligereza y gana resistencia.",
        properties: {
            hardness: 9,
            fragility: 1,
            temperature: 5,
            magicalAffinity: 7,
            elementalAffinity: ["air", "light"]
        },
        uses: ["light_armor", "fast_weapons", "advanced_tools"],
        sources: ["crafting"],
        processing: "advanced"
    },
    {
        id: "orespawn:jade_alloy",
        name: "Aleación de jade",
        rarity: "rare",
        category: "alloy",
        description: "Material protector que combina la resistencia del jade con la ligereza del mithril.",
        properties: {
            hardness: 8,
            fragility: 2,
            temperature: 4,
            magicalAffinity: 7,
            elementalAffinity: ["nature", "earth"]
        },
        uses: ["protective_armor", "pet_armor", "nature_equipment"],
        sources: ["crafting"],
        processing: "advanced"
    },
    {
        id: "orespawn:arcane_alloy",
        name: "Aleación arcana",
        rarity: "epic",
        category: "alloy",
        description: "Aleación mágica creada mediante la combinación de tres gemas elementales.",
        properties: {
            hardness: 7,
            fragility: 3,
            temperature: 6,
            magicalAffinity: 10,
            elementalAffinity: ["fire", "ice", "light", "shadow"]
        },
        uses: ["magic_weapons", "arcane_armor", "spell_focus"],
        sources: ["crafting"],
        processing: "arcane"
    },
    {
        id: "orespawn:composite_adamantium",
        name: "Adamantium compuesto",
        rarity: "epic",
        category: "alloy",
        description: "Adamantium combinado con vibranium para crear una aleación de enorme resistencia y absorción de impactos.",
        properties: {
            hardness: 10,
            fragility: 1,
            temperature: 9,
            magicalAffinity: 6,
            elementalAffinity: ["earth", "lightning"]
        },
        uses: ["heavy_armor", "advanced_shields", "heavy_weapons"],
        sources: ["crafting"],
        processing: "advanced"
    },
    {
        id: "orespawn:void_metal",
        name: "Metal del Vacío",
        rarity: "legendary",
        category: "alloy",
        description: "Metal impregnado con energía del Vacío, capaz de canalizar fuerzas espaciales.",
        properties: {
            hardness: 9,
            fragility: 2,
            temperature: 1,
            magicalAffinity: 10,
            elementalAffinity: ["shadow", "chaos"]
        },
        uses: ["void_weapons", "portals", "teleportation_equipment"],
        sources: ["crafting"],
        processing: "arcane"
    },
    {
        id: "orespawn:chaos_alloy",
        name: "Aleación del Caos",
        rarity: "mythic",
        category: "alloy",
        description: "Aleación mítica de poder extremo, capaz de soportar temperaturas y energías caóticas.",
        properties: {
            hardness: 10,
            fragility: 1,
            temperature: 10,
            magicalAffinity: 10,
            elementalAffinity: ["chaos", "fire", "lightning"]
        },
        uses: ["mythic_weapons", "mythic_armor", "chaos_artifacts"],
        sources: ["crafting"],
        processing: "legendary"
    }
];

export function initializeAlloyCatalog() {
    for (const alloy of ALLOYS) {
        registerMaterial(alloy);
    }

    console.warn(
        `[Orespawn Reborn] Aleaciones registradas: ${ALLOYS.length}`
    );
}
