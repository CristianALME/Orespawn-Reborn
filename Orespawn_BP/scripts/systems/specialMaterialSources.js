// High-tier materials have working sources in this first playable release.
const SPECIAL_SOURCES = [
    {
        id: "vibranium_elder_guardian",
        materialId: "orespawn:vibranium_ingot",
        entityTypeId: "minecraft:elder_guardian",
        type: "boss",
        name: "Anciano guardián",
        chance: 100,
        guaranteed: true,
        description: "Drop garantizado al derrotar a un anciano guardián."
    },
    {
        id: "void_crystal_ender_dragon",
        materialId: "orespawn:void_crystal",
        entityTypeId: "minecraft:ender_dragon",
        type: "boss",
        name: "Dragón del End",
        chance: 100,
        guaranteed: true,
        description: "Drop garantizado al derrotar al dragón del End."
    },
    {
        id: "chaos_material_wither",
        materialId: "orespawn:chaos_material",
        entityTypeId: "minecraft:wither",
        type: "boss",
        name: "Wither",
        chance: 100,
        guaranteed: true,
        description: "Drop garantizado al derrotar al Wither."
    }
];

const SOURCE_REGISTRY = new Map();
const SOURCES_BY_ENTITY = new Map();

export function initializeSpecialMaterialSources() {
    SOURCE_REGISTRY.clear();
    SOURCES_BY_ENTITY.clear();

    for (const source of SPECIAL_SOURCES) {
        const safeSource = Object.freeze({ ...source });
        SOURCE_REGISTRY.set(safeSource.id, safeSource);
        SOURCES_BY_ENTITY.set(safeSource.entityTypeId, safeSource);
    }

    console.warn(
        `[Orespawn Reborn] Fuentes especiales activas: ${SOURCE_REGISTRY.size}`
    );
}

export function getAllSpecialSources() {
    return [...SOURCE_REGISTRY.values()];
}

export function getSpecialSourcesByMaterial(materialId) {
    return getAllSpecialSources().filter(source => source.materialId === materialId);
}

export function getSpecialSourcesByType(type) {
    return getAllSpecialSources().filter(source => source.type === type);
}

export function getSpecialSourceById(sourceId) {
    return SOURCE_REGISTRY.get(sourceId);
}

export function getBossMaterialDrop(entityTypeId) {
    return SOURCES_BY_ENTITY.get(entityTypeId);
}

export function getSpecialSourceCount() {
    return SOURCE_REGISTRY.size;
}
