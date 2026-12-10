
const fs = require("node:fs");
const path = require("node:path");

const BP = path.join("Orespawn_BP", "items");
const ATLAS = path.join(
  "Orespawn_RP",
  "textures",
  "item_texture.json"
);

const hachas = [
  ["rose_quartz", "Cuarzo Rosa", 6, 250, 6, "iron"],
  ["fluorite", "Fluorita", 6, 300, 6, "iron"],
  ["malachite", "Malaquita", 7, 400, 7, "iron"],
  ["jade", "Jade", 7, 500, 7, "iron"],
  ["topaz", "Topacio", 7, 600, 8, "iron"],
  ["sapphire", "Zafiro", 8, 700, 8, "diamond"],
  ["ruby", "Rubí", 8, 800, 9, "diamond"],
  ["aquamarine", "Aguamarina", 8, 850, 9, "diamond"],
  ["alexandrite", "Alejandrita", 9, 950, 10, "diamond"],
  ["black_opal", "Ópalo Negro", 9, 1100, 10, "diamond"],
  ["mithril", "Mithril", 9, 1200, 11, "diamond"],
  ["adamantium", "Adamantium", 10, 1500, 12, "netherite"],
  ["vibranium", "Vibranium", 11, 2200, 14, "netherite"],
  ["void_crystal", "Cristal del Vacío", 12, 2800, 16, "netherite"],
  ["chaos", "Caos", 14, 4000, 18, "netherite"]
];

const tierTags = {
  iron: "minecraft:iron_tier",
  diamond: "minecraft:diamond_tier",
  netherite: "minecraft:netherite_tier"
};

function crearDefinicion([material, nombre, damage, durability, speed, tier]) {
  const id = `${material}_axe`;

  return {
    format_version: "1.21.90",
    "minecraft:item": {
      description: {
        identifier: `orespawn:${id}`,
        menu_category: {
          category: "equipment"
        }
      },
      components: {
        "minecraft:icon": {
          textures: {
            default: `orespawn:${id}`
          }
        },
        "minecraft:display_name": {
          value: `Hacha de ${nombre}`
        },
        "minecraft:max_stack_size": 1,
        "minecraft:hand_equipped": true,
        "minecraft:damage": damage,
        "minecraft:durability": {
          max_durability: durability
        },
        "minecraft:enchantable": {
          slot: "axe",
          value: 15
        },
        "minecraft:digger": {
          use_efficiency: true,
          destroy_speeds: [
            {
              block: {
                tags: "query.any_tag('wood')"
              },
              speed
            }
          ]
        },
        "minecraft:tags": {
          tags: [
            "minecraft:is_tool",
            "minecraft:is_axe",
            "minecraft:digger",
            tierTags[tier]
          ]
        }
      }
    }
  };
}

function main() {
  if (!fs.existsSync(BP)) {
    throw new Error(`No encuentro la carpeta: ${BP}`);
  }

  if (!fs.existsSync(ATLAS)) {
    throw new Error(`No encuentro el atlas: ${ATLAS}`);
  }

  const atlas = JSON.parse(fs.readFileSync(ATLAS, "utf8"));

  for (const hacha of hachas) {
    const [material] = hacha;
    const id = `${material}_axe`;
    const archivo = path.join(BP, `${id}.json`);

    if (fs.existsSync(archivo)) {
      throw new Error(
        `Ya existe ${archivo}. No lo sobrescribo para proteger tus archivos.`
      );
    }

    fs.writeFileSync(
      archivo,
      JSON.stringify(crearDefinicion(hacha), null, 2) + "\n",
      "utf8"
    );

    const clave = `orespawn:${id}`;

    if (atlas.texture_data[clave]) {
      throw new Error(`La textura ${clave} ya existe en el atlas.`);
    }

    atlas.texture_data[clave] = {
      textures: `textures/items/axe/${id}`
    };

    console.log(`Creada: ${id}.json`);
  }

  fs.writeFileSync(
    ATLAS,
    JSON.stringify(atlas, null, 2) + "\n",
    "utf8"
  );

  console.log("\n¡15 hachas creadas y atlas actualizado!");
}

main();
