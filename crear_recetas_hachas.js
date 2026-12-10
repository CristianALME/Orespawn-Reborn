
const fs = require("node:fs");
const path = require("node:path");

const RECIPES = path.join("Orespawn_BP", "recipes");

const materiales = [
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

function crearReceta(material) {
  const id = `${material}_axe`;

  return {
    format_version: "1.20.10",
    "minecraft:recipe_shaped": {
      description: {
        identifier: `orespawn:${id}`
      },
      tags: ["crafting_table"],
      pattern: [
        " PP",
        " SP",
        " S "
      ],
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
        item: `orespawn:${id}`,
        count: 1
      }
    }
  };
}

function main() {
  if (!fs.existsSync(RECIPES)) {
    throw new Error(`No existe la carpeta ${RECIPES}`);
  }

  for (const material of materiales) {
    const id = `${material}_axe`;
    const archivo = path.join(RECIPES, `${id}.json`);

    if (fs.existsSync(archivo)) {
      throw new Error(
        `Ya existe ${archivo}. No se sobrescribió ningún archivo.`
      );
    }

    fs.writeFileSync(
      archivo,
      JSON.stringify(crearReceta(material), null, 2) + "\n",
      "utf8"
    );

    console.log(`Receta creada: ${id}`);
  }

  console.log("\n¡15 recetas de hachas creadas!");
}

main();
