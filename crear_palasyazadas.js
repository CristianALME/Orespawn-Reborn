
const fs = require("fs");
const path = require("path");

const ROOT = __dirname;

const BP = path.join(ROOT, "Orespawn_BP");
const RP = path.join(ROOT, "Orespawn_RP");

const ITEMS = path.join(BP, "items");
const RECIPES = path.join(BP, "recipes");

const ATLAS = path.join(RP, "textures", "item_texture.json");

const MATERIALS = [
    "rose_quartz",
    "fluorite",
    "malachite",
    "jade",
    "topaz",
    "sapphire",
    "ruby",
    "aquamarine",
    "alexandrite",
    "black_opal",
    "mithril",
    "adamantium",
    "vibranium",
    "void_crystal",
    "chaos"
];

const NAMES = {
    rose_quartz: "cuarzo rosa",
    fluorite: "fluorita",
    malachite: "malaquita",
    jade: "jade",
    topaz: "topacio",
    sapphire: "zafiro",
    ruby: "rubí",
    aquamarine: "aguamarina",
    alexandrite: "alejandrita",
    black_opal: "ópalo negro",
    mithril: "mithril",
    adamantium: "adamantium",
    vibranium: "vibranium",
    void_crystal: "cristal del vacío",
    chaos: "caos"
};

const TOOLS = [
    {
        type: "shovel",
        spanish: "Pala",
        enchantment: "shovel",
        itemTag: "minecraft:is_shovel",
        blockTag: "minecraft:is_shovel_item_destructible",
        pattern: [" P ", " S ", " S "]
    },
    {
        type: "hoe",
        spanish: "Azada",
        enchantment: "hoe",
        itemTag: "minecraft:is_hoe",
        blockTag: "minecraft:is_hoe_item_destructible",
        pattern: ["PP ", " S ", " S "]
    }
];

function readJSON(file) {
    return JSON.parse(fs.readFileSync(file, "utf8"));
}

function writeJSON(file, data) {
    fs.writeFileSync(
        file,
        JSON.stringify(data, null, 2) + "\n",
        "utf8"
    );
}

function replaceDeep(value, oldId, newId) {
    if (typeof value === "string") {
        return value.replaceAll(oldId, newId);
    }

    if (Array.isArray(value)) {
        return value.map(v => replaceDeep(v, oldId, newId));
    }

    if (value && typeof value === "object") {
        for (const key of Object.keys(value)) {
            value[key] = replaceDeep(value[key], oldId, newId);
        }
    }

    return value;
}

// Comprobamos la plantilla.
const templateFile = path.join(ITEMS, "rose_quartz_axe.json");

if (!fs.existsSync(templateFile)) {
    throw new Error("No existe rose_quartz_axe.json");
}

const template = readJSON(templateFile);

// Comprobamos las texturas antes de generar.
const missing = [];

for (const tool of TOOLS) {
    for (const material of MATERIALS) {
        const texture = path.join(
            RP,
            "textures",
            "items",
            tool.type,
            `${material}_${tool.type}.png`
        );

        if (!fs.existsSync(texture)) {
            missing.push(texture);
        }
    }
}

if (missing.length) {
    console.error("Faltan estas texturas:");
    missing.forEach(file => console.error(file));
    throw new Error("Generación cancelada. No se modificaron archivos.");
}

// Leemos el atlas.
const atlas = readJSON(ATLAS);

if (!atlas.texture_data) {
    throw new Error("El atlas no contiene texture_data");
}

let generatedItems = 0;
let generatedRecipes = 0;
let generatedTextures = 0;

for (const tool of TOOLS) {
    for (let i = 0; i < MATERIALS.length; i++) {
        const material = MATERIALS[i];

        const oldId = `${material}_axe`;
        const id = `${material}_${tool.type}`;
        const key = `orespawn:${id}`;

        const itemFile = path.join(ITEMS, `${id}.json`);
        const recipeFile = path.join(RECIPES, `${id}.json`);

        if (fs.existsSync(itemFile) || fs.existsSync(recipeFile)) {
            throw new Error(`Ya existe un archivo de ${id}. No se sobrescribió.`);
        }

        // Clonamos la plantilla de hacha.
        const item = JSON.parse(JSON.stringify(template));

        // Actualizamos referencias internas.
        replaceDeep(item, oldId, id);

        const definition = item["minecraft:item"];
        const components = definition.components;

        definition.description.identifier = key;

        // Nombre visible.
        components["minecraft:display_name"] = {
            value: `${tool.spanish} de ${NAMES[material]}`
        };

        // Icono.
        components["minecraft:icon"] = {
            texture: key
        };

        // Encantamientos propios de cada herramienta.
        components["minecraft:enchantable"].slot = tool.enchantment;

        // Velocidad progresiva.
        const speed = 6 + i;

        components["minecraft:digger"] = {
            use_efficiency: true,
            destroy_speeds: [
                {
                    block: {
                        tags: `query.any_tag('${tool.blockTag}')`
                    },
                    speed
                }
            ]
        };

        // Etiquetas de la herramienta.
        const tags = components["minecraft:tags"].tags;

        const oldToolTags = [
            "minecraft:is_axe",
            "minecraft:is_pickaxe",
            "minecraft:is_shovel",
            "minecraft:is_hoe"
        ];

        const newTags = tags.filter(tag => !oldToolTags.includes(tag));

        newTags.push(tool.itemTag);

        components["minecraft:tags"].tags = [
            ...new Set(newTags)
        ];

        writeJSON(itemFile, item);
        generatedItems++;

        // Receta.
        const recipe = {
            format_version: "1.20.10",
            "minecraft:recipe_shaped": {
                description: {
                    identifier: key
                },
                tags: ["crafting_table"],
                pattern: tool.pattern,
                key: {
                    P: {
                        item: `orespawn:${material}`
                    },
                    S: {
                        item: "minecraft:stick"
                    }
                },
                unlock: [
                    {
                        item: `orespawn:${material}`
                    }
                ],
                result: {
                    item: key,
                    count: 1
                }
            }
        };

        writeJSON(recipeFile, recipe);
        generatedRecipes++;

        // Atlas.
        if (atlas.texture_data[key]) {
            throw new Error(`La textura ${key} ya existe en el atlas`);
        }

        atlas.texture_data[key] = {
            textures: `textures/items/${tool.type}/${id}`
        };

        generatedTextures++;
    }
}

// Guardamos el atlas conservando las entradas existentes.
writeJSON(ATLAS, atlas);

console.log("--------------------------------");
console.log("ORESPAWN REBORN");
console.log("--------------------------------");
console.log(`Objetos creados: ${generatedItems}`);
console.log(`Recetas creadas: ${generatedRecipes}`);
console.log(`Texturas añadidas: ${generatedTextures}`);
console.log("Generación finalizada.");
