
const HOSTILE_ENTITIES = new Set([
    "minecraft:zombie",
    "minecraft:husk",
    "minecraft:drowned",
    "minecraft:zombie_villager",
    "minecraft:skeleton",
    "minecraft:stray",
    "minecraft:bogged",
    "minecraft:wither_skeleton",
    "minecraft:creeper",
    "minecraft:spider",
    "minecraft:cave_spider",
    "minecraft:witch",
    "minecraft:slime",
    "minecraft:magma_cube",
    "minecraft:phantom",
    "minecraft:silverfish",
    "minecraft:endermite",
    "minecraft:blaze",
    "minecraft:ghast",
    "minecraft:guardian",
    "minecraft:elder_guardian",
    "minecraft:shulker",
    "minecraft:vindicator",
    "minecraft:evocation_illager",
    "minecraft:pillager",
    "minecraft:ravager",
    "minecraft:vex",
    "minecraft:warden",
    "minecraft:breeze",
    "minecraft:hoglin",
    "minecraft:zoglin",
    "minecraft:piglin_brute",
    "minecraft:wither",
    "minecraft:parched",
    "minecraft:zombie_villager_v2",
    "minecraft:creaking",
]);

const BOSS_ENTITIES = new Set([
    "minecraft:wither",
    "minecraft:ender_dragon"
]);

const PASSIVE_ENTITIES = new Set([
    "minecraft:cow",
    "minecraft:sheep",
    "minecraft:pig",
    "minecraft:chicken",
    "minecraft:horse",
    "minecraft:donkey",
    "minecraft:mule",
    "minecraft:llama",
    "minecraft:trader_llama",
    "minecraft:rabbit",
    "minecraft:turtle",
    "minecraft:cat",
    "minecraft:ocelot",
    "minecraft:parrot",
    "minecraft:fox",
    "minecraft:mooshroom",
    "minecraft:bat",
    "minecraft:cod",
    "minecraft:salmon",
    "minecraft:tropicalfish",
    "minecraft:pufferfish",
    "minecraft:squid",
    "minecraft:glow_squid",
    "minecraft:axolotl",
    "minecraft:frog",
    "minecraft:tadpole",
    "minecraft:sniffer",
    "minecraft:armadillo",
    "minecraft:villager",
    "minecraft:wandering_trader"
]);

const NEUTRAL_ENTITIES = new Set([
    "minecraft:iron_golem",
    "minecraft:snow_golem",
    "minecraft:wolf",
    "minecraft:bee",
    "minecraft:enderman",
    "minecraft:piglin",
    "minecraft:polar_bear",
    "minecraft:dolphin",
    "minecraft:goat",
    "minecraft:zombie_pigman",
    // Montura neutral (auditoria 2026-12-12): no es hostil,
    // su baja no debe entrar en el historial Ruby.
    "minecraft:zombie_nautilus",
]);

const ALLIED_ENTITIES = new Set([
    "minecraft:player"
]);

function getEntityInfo(entityOrTypeId) {
    const isEntity = typeof entityOrTypeId !== "string";

    const typeId = isEntity
        ? entityOrTypeId?.typeId
        : entityOrTypeId;

    let families = [];

    if (isEntity && entityOrTypeId) {
        try {
            const component = entityOrTypeId.getComponent(
                "minecraft:type_family"
            );

            families = component?.getTypeFamilies() ?? [];
        } catch {
            families = [];
        }
    }

    return { typeId, families };
}

export function getEntityRelation(entityOrTypeId) {
    const { typeId, families } = getEntityInfo(entityOrTypeId);

    if (!typeId) return "unknown";

    // Aliados: jugadores y criaturas Ruby. Los mobs nuevos
    // desde cero llevan la familia ruby_mobs (decision
    // 2026-12-12) ademas de orespawn_ruby_ally, que es el
    // puente con Zombie, Creeper, Warden, Abeja y Enderman.
    // Ninguna criatura Ruby entra en el historial.
    if (
        ALLIED_ENTITIES.has(typeId) ||
        typeId.startsWith("orespawn:ruby_") ||
        families.includes("orespawn_ruby_ally") ||
        families.includes("ruby_mobs")
    ) {
        return "ally";
    }

    // Jefes: categoría separada de los enemigos normales.
    if (
        BOSS_ENTITIES.has(typeId) ||
        families.includes("boss") ||
        families.includes("orespawn_boss")
    ) {
        return "boss";
    }

    // Enemigos personalizados mediante familia.
    if (families.includes("orespawn_hostile")) {
        return "hostile";
    }

    if (HOSTILE_ENTITIES.has(typeId)) {
        return "hostile";
    }

    if (PASSIVE_ENTITIES.has(typeId)) {
        return "passive";
    }

    if (NEUTRAL_ENTITIES.has(typeId)) {
        return "neutral";
    }

    return "unknown";
}

export function isHostileEntity(entityOrTypeId) {
    return getEntityRelation(entityOrTypeId) === "hostile";
}

export function isAlliedEntity(entityOrTypeId) {
    return getEntityRelation(entityOrTypeId) === "ally";
}

export function canRubyAttack(entityOrTypeId) {
    return isHostileEntity(entityOrTypeId);
}
