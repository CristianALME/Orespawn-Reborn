
"use strict";

/**
 * ORESPAWN REBORN
 * RUBY COMBAT RULES
 *
 * Objetivos comunes de todas las criaturas Ruby.
 * No modifica sus ataques ni habilidades.
 */

const HOSTILE_FAMILIES = [
    "monster",
    "zombie",
    "husk",
    "drowned",
    "zombie_villager",
    "skeleton",
    "stray",
    "bogged",
    "wither_skeleton",
    "creeper",
    "spider",
    "cavespider",
    "silverfish",
    "endermite",
    "illager",
    "witch",
    "blaze",
    "ghast",
    "guardian",
    "elderguardian",
    "magmacube",
    "slime",
    "phantom",
    "vex",
    "warden",
    "breeze",
    "hoglin",
    "zoglin",
    "ravager",
    "shulker",
    "parched",
    "zombie_nautilus",
    "creaking",
    "piglin_brute",
    "wither",
    "enderdragon",
    "boss",
    "orespawn_boss",
    "orespawn_hostile"
];

const EXCLUDED_FAMILIES = [
    "player",
    "orespawn_ruby_ally",

    // Neutrales
    "enderman",
    "piglin",
    "zombie_pigman",
    "irongolem",
    "snowgolem",
    "wolf",
    "bee",
    "polar_bear",
    "dolphin",
    "goat",

    // Pasivos
    "villager",
    "wandering_trader",
    "cow",
    "sheep",
    "pig",
    "chicken",
    "horse",
    "donkey",
    "mule",
    "llama",
    "rabbit",
    "turtle",
    "cat",
    "ocelot",
    "parrot",
    "fox",
    "mooshroom",
    "bat",
    "cod",
    "salmon",
    "tropicalfish",
    "pufferfish",
    "squid",
    "glow_squid",
    "axolotl",
    "frog",
    "tadpole",
    "sniffer",
    "armadillo"
];

function createFamilyFilter(family) {
    return {
        test: "is_family",
        subject: "other",
        value: family
    };
}

function createCombatFilter() {
    return {
        all_of: [
            {
                any_of: HOSTILE_FAMILIES.map(createFamilyFilter)
            },
            ...EXCLUDED_FAMILIES.map(family => ({
                test: "is_family",
                subject: "other",
                operator: "!=",
                value: family
            }))
        ]
    };
}

function createCombatEntityTypes() {
    return [
        {
            filters: createCombatFilter()
        }
    ];
}

function applyRubyCombatRules(document) {
    const entity = document?.["minecraft:entity"];

    if (!entity || typeof entity !== "object") {
        throw new Error(
            "No se puede aplicar Ruby Combat Rules: falta minecraft:entity."
        );
    }

    if (!entity.components || typeof entity.components !== "object") {
        throw new Error(
            "No se puede aplicar Ruby Combat Rules: faltan components."
        );
    }

    const components = entity.components;
    const changes = [];
    const warnings = [];

    const targets = [
        "minecraft:behavior.nearest_attackable_target",
        "minecraft:behavior.hurt_by_target"
    ];

    for (const componentId of targets) {
        let component = components[componentId];

        // El Warden necesita adquisición automática de objetivos.
        if (
            componentId === "minecraft:behavior.nearest_attackable_target" &&
            (!component || typeof component !== "object")
        ) {
            component = {
                priority: 2,
                within_radius: 25,
                reselect_targets: true
            };

            components[componentId] = component;

            changes.push({
                operation: "createRubyTargetSelector",
                component: componentId
            });
        }

        if (!component || typeof component !== "object") {
            warnings.push({
                component: componentId,
                reason: "No existe. Se conserva sin modificar."
            });
            continue;
        }

        component.entity_types = createCombatEntityTypes();

        changes.push({
            operation: "applyRubyCombatRules",
            component: componentId,
            hostileFamilies: HOSTILE_FAMILIES.length,
            excludedFamilies: EXCLUDED_FAMILIES.length
        });
    }

    // El sistema de ira del Warden solo debe reconocer enemigos válidos.
    const angerLevel = components["minecraft:anger_level"];

    if (angerLevel && typeof angerLevel === "object") {
        angerLevel.nuisance_filter = createCombatFilter();

        changes.push({
            operation: "applyRubyAngerFilter",
            component: "minecraft:anger_level"
        });
    }

    for (const componentId of targets) {
        const component = components[componentId];

        if (!component || typeof component !== "object") {
            warnings.push({
                component: componentId,
                reason: "El componente no existe. No se ha creado automáticamente."
            });
            continue;
        }

        component.entity_types = createCombatEntityTypes();

        changes.push({
            operation: "applyRubyCombatRules",
            component: componentId,
            hostileFamilies: HOSTILE_FAMILIES.length,
            excludedFamilies: EXCLUDED_FAMILIES.length
        });
    }

    return {
        document,
        changes,
        warnings
    };
}

module.exports = {
    HOSTILE_FAMILIES,
    EXCLUDED_FAMILIES,
    createCombatFilter,
    createCombatEntityTypes,
    applyRubyCombatRules
};
