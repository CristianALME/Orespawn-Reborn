// Crystal Dimension - Seccion B/C v10.7 (conversion 6 chunks por delante, tras la niebla).
// Conversion de la generacion natural a bloques PROPIOS orespawn:crystal_*
// con textura del bloque original super transparente (como stained glass).
// Mapa amplio Overworld 26.70: pasto/tierra/piedra/deepslate/arenas/troncos/
// hojas/nieve/hielo/plantas duras/coral/prismarina/materiales de aldea y
// minerales vanilla -> mineral de cristal transparente con borde dorado.
// Agua, lava, cuevas y bedrock intactos. Hojas antes que troncos (sin decay).
// Al convertir cada chunk se limpian los items flotantes (flores/semillas
// que se desprenden). Aldeanos y golem de hierro NO se retiran; el resto de
// mobs naturales si (poblacion Crystal: seccion F). Las estructuras no se
// pueden impedir al generar: sus materiales se convierten a cristal, asi
// las aldeas quedan de cristal con sus aldeanos y golem.
import { ItemStack, system, world } from "@minecraft/server";

const CX = 1010000, CZ = 1000000;
const RADIUS = 512;
const PAINTING = "orespawn:cuadro_cristal";
const MARKER = "orespawn:crystal_deepslate";
const SPAWN_CHUNKS = 4; // llegada: 9x9 chunks (144x144) convertidos ANTES de viajar
const CONVERT_CHUNKS = 6; // explorando: convertir a 6 chunks, tras la niebla (20-52 bloques)
const SCAN_TICKS = 5; // reescanear seguido: los chunks recien cargados entran en cola sin esperar
const C = (n) => `orespawn:crystal_${n}`;
const PHASES = [
    { yFrom: 0, yTo: 255, map: [
        // Vegetacion primero: fill a aire NO suelta drops, asi plantas/flores
        // desaparecen sin item volando al convertir su bloque de apoyo.
        ["minecraft:tallgrass", "minecraft:air"], ["minecraft:short_grass", "minecraft:air"],
        ["minecraft:fern", "minecraft:air"], ["minecraft:double_plant", "minecraft:air"],
        ["minecraft:red_flower", "minecraft:air"], ["minecraft:yellow_flower", "minecraft:air"],
        ["minecraft:sapling", "minecraft:air"], ["minecraft:deadbush", "minecraft:air"],
        ["minecraft:brown_mushroom", "minecraft:air"], ["minecraft:red_mushroom", "minecraft:air"],
        ["minecraft:vine", "minecraft:air"], ["minecraft:waterlily", "minecraft:air"],
        ["minecraft:seagrass", "minecraft:air"], ["minecraft:kelp", "minecraft:air"],
        ["minecraft:sweet_berry_bush", "minecraft:air"], ["minecraft:azalea", "minecraft:air"],
        ["minecraft:flowering_azalea", "minecraft:air"], ["minecraft:moss_carpet", "minecraft:air"],
        ["minecraft:pink_petals", "minecraft:air"], ["minecraft:wildflowers", "minecraft:air"],
        ["minecraft:glow_lichen", "minecraft:air"], ["minecraft:hanging_roots", "minecraft:air"],
        ["minecraft:spore_blossom", "minecraft:air"], ["minecraft:cave_vines", "minecraft:air"],
        ["minecraft:grass_block", C("grass")], ["minecraft:moss_block", C("grass")],
        ["minecraft:mycelium", C("mycelium")], ["minecraft:dirt", C("dirt")],
        ["minecraft:coarse_dirt", C("dirt")], ["minecraft:podzol", C("dirt")],
        ["minecraft:rooted_dirt", C("dirt")], ["minecraft:farmland", C("dirt")],
        ["minecraft:mud", C("mud")], ["minecraft:packed_mud", C("mud")],
        ["minecraft:sand", C("sand")], ["minecraft:red_sand", C("terracotta")],
        ["minecraft:clay", C("clay")], ["minecraft:dirt_path", C("path")],
        ["minecraft:snow", C("snow")], ["minecraft:powder_snow", C("snow")],
        ["minecraft:ice", C("ice")], ["minecraft:packed_ice", C("ice")], ["minecraft:blue_ice", C("ice")],
        ["minecraft:cactus", C("cactus")], ["minecraft:bamboo", C("bamboo")], ["minecraft:reeds", C("bamboo")],
        ["minecraft:pumpkin", C("pumpkin")], ["minecraft:melon_block", C("melon")],
        ["minecraft:hay_block", C("hay")], ["minecraft:brown_mushroom_block", C("mushroom")],
        ["minecraft:red_mushroom_block", C("mushroom")], ["minecraft:mushroom_stem", C("mushroom")],
        ["minecraft:prismarine", C("prismarine")], ["minecraft:sea_lantern", C("prismarine")],
    ]},
    { yFrom: 0, yTo: 255, map: [ // hojas antes que troncos
        ["minecraft:oak_leaves", C("leaves")], ["minecraft:spruce_leaves", C("leaves_dark")],
        ["minecraft:birch_leaves", C("leaves")], ["minecraft:jungle_leaves", C("leaves")],
        ["minecraft:acacia_leaves", C("leaves")], ["minecraft:dark_oak_leaves", C("leaves_dark")],
        ["minecraft:mangrove_leaves", C("leaves_dark")], ["minecraft:cherry_leaves", C("leaves_pink")],
        ["minecraft:pale_oak_leaves", C("leaves_white")], ["minecraft:azalea_leaves", C("leaves")],
        ["minecraft:flowering_azalea_leaves", C("leaves")],
    ]},
    { yFrom: 0, yTo: 255, map: [ // troncos y materiales de aldea
        ["minecraft:oak_log", C("log")], ["minecraft:spruce_log", C("log")], ["minecraft:jungle_log", C("log")],
        ["minecraft:dark_oak_log", C("log")], ["minecraft:acacia_log", C("log")], ["minecraft:mangrove_log", C("log")],
        ["minecraft:birch_log", C("log_light")], ["minecraft:pale_oak_log", C("log_light")], ["minecraft:cherry_log", C("log_pink")],
        ["minecraft:mangrove_roots", C("log")],
        ["minecraft:oak_planks", C("planks")], ["minecraft:spruce_planks", C("planks")], ["minecraft:birch_planks", C("planks")],
        ["minecraft:oak_stairs", C("planks")], ["minecraft:spruce_stairs", C("planks")],
        ["minecraft:cobblestone_stairs", C("bricks")], ["minecraft:oak_slab", C("planks")],
        ["minecraft:cobblestone_slab", C("bricks")], ["minecraft:oak_fence", C("planks")],
        ["minecraft:cobblestone_wall", C("bricks")], ["minecraft:glass", C("glass")], ["minecraft:glass_pane", C("glass")],
        ["minecraft:white_wool", C("wool")], ["minecraft:bookshelf", C("planks")],
    ]},
    { yFrom: -64, yTo: 255, map: [ // piedra y minerales
        ["minecraft:stone", C("stone")], ["minecraft:cobblestone", C("stone")], ["minecraft:mossy_cobblestone", C("grass")],
        ["minecraft:andesite", C("stone")], ["minecraft:diorite", C("stone")], ["minecraft:granite", C("stone")],
        ["minecraft:calcite", C("stone")], ["minecraft:stone_bricks", C("bricks")], ["minecraft:bricks", C("bricks")],
        ["minecraft:sandstone", C("sand")], ["minecraft:red_sandstone", C("terracotta")],
        ["minecraft:terracotta", C("terracotta")], ["minecraft:gravel", C("gravel")],
        ["minecraft:dripstone_block", C("dirt")], ["minecraft:basalt", C("basalt")], ["minecraft:blackstone", C("basalt")],
        ["minecraft:obsidian", C("obsidian")], ["minecraft:netherrack", C("netherrack")], ["minecraft:end_stone", C("end_stone")],
        ["minecraft:coal_ore", C("coal_ore")], ["minecraft:deepslate_coal_ore", C("coal_ore")],
        ["minecraft:iron_ore", C("iron_ore")], ["minecraft:deepslate_iron_ore", C("iron_ore")],
        ["minecraft:copper_ore", C("copper_ore")], ["minecraft:deepslate_copper_ore", C("copper_ore")],
        ["minecraft:gold_ore", C("gold_ore")], ["minecraft:deepslate_gold_ore", C("gold_ore")],
        ["minecraft:redstone_ore", C("redstone_ore")], ["minecraft:deepslate_redstone_ore", C("redstone_ore")],
        ["minecraft:lapis_ore", C("lapis_ore")], ["minecraft:deepslate_lapis_ore", C("lapis_ore")],
        ["minecraft:diamond_ore", C("diamond_ore")], ["minecraft:deepslate_diamond_ore", C("diamond_ore")],
        ["minecraft:emerald_ore", C("emerald_ore")], ["minecraft:deepslate_emerald_ore", C("emerald_ore")],
    ]},
    { yFrom: -64, yTo: 63, map: [
        ["minecraft:deepslate", C("deepslate")], ["minecraft:cobbled_deepslate", C("deepslate")],
        ["minecraft:tuff", C("stone")],
    ]},
];

const cooldowns = new Map();
const converted = new Set();
const queued = new Set();
const queue = [];                            // trabajos {cx, cz, phase, pair, y}
const waiting = new Map(); // id -> {since, shown} progreso de precarga
const fogged = new Set();
let lastScanChunk = "";
let spawnY = 120;                            // se recalcula al llegar
let tickingCenter = "";
const lastPos = new Map(); // id -> {x,z} para saber hacia donde avanza

const inZone = (loc) =>
    Math.abs(loc.x - CX) <= RADIUS + 64 &&
    Math.abs(loc.z - CZ) <= RADIUS + 64;
const chunkInside = (cx, cz) =>
    Math.abs(cx * 16 + 8 - CX) <= RADIUS && Math.abs(cz * 16 + 8 - CZ) <= RADIUS;
const key = (cx, cz) => cx + "," + cz;
function loaded(dim, x, y, z) {
    try { return !!dim.getBlock({ x, y, z }); } catch { return false; }
}
function cmd(dim, text) { try { dim.runCommand(text); } catch { } }
function fill(dim, x1, y1, z1, x2, y2, z2, type) {
    cmd(dim, `fill ${x1} ${y1} ${z1} ${x2} ${y2} ${z2} ${type}`);
}
function ensureTicking(dim, loc) {
    const pcx = Math.floor(loc.x / 16), pcz = Math.floor(loc.z / 16);
    // 13x13 chunks (+-6) en 4 ticking areas (una sola pasa de 100 chunks).
    // Recentrar al cambiar de chunk: si no, delante quedan 5 y no 6.
    if (tickingCenter === pcx + "," + pcz) return;
    tickingCenter = pcx + "," + pcz;
    const xr = [[pcx - 6, pcx], [pcx + 1, pcx + 6]];
    const zr = [[pcz - 6, pcz], [pcz + 1, pcz + 6]];
    let n = 0;
    for (const [x1, x2] of xr) for (const [z1, z2] of zr) {
        cmd(dim, `tickingarea remove orespawn_crystal_${n}`);
        cmd(dim, `tickingarea add ${x1 * 16} 64 ${z1 * 16} ${x2 * 16 + 15} 64 ${z2 * 16 + 15} orespawn_crystal_${n} true`);
        n++;
    }
}
function dropTicking(dim) {
    tickingCenter = "";
    for (let n = 0; n < 4; n++) cmd(dim, `tickingarea remove orespawn_crystal_${n}`);
    cmd(dim, "tickingarea remove orespawn_crystal");
}
function setFog(player, on, force) {
    if (!force && on === fogged.has(player.id)) return;
    const name = String(player.name).replace(/["\\]/g, "");
    try {
        player.dimension.runCommand(on
            ? `fog @a[name="${name}"] push orespawn:crystal_fog orespawn_crystal`
            : `fog @a[name="${name}"] remove orespawn_crystal`);
        if (on) fogged.add(player.id); else fogged.delete(player.id);
    } catch { fogged.delete(player.id); }
}

function isConverted(dim, cx, cz) {
    if (converted.has(key(cx, cz))) return true;
    try {
        const done = dim.getBlock({ x: cx * 16, y: -64, z: cz * 16 })?.typeId === MARKER;
        if (done) converted.add(key(cx, cz));
        return done;
    } catch { return false; }
}

// Conversion por presupuesto: cada trabajo guarda fase/pareja/banda y se
// ejecutan como maximo FILLS_PER_TICK comandos fill por tick. Antes una
// fase entera (hasta ~170 fill escaneando 32768 bloques cada uno) caia en
// un solo tick: ese era el tiron principal.
const FILLS_PER_TICK = 20;
const FILLS_BACKLOG = 40; // solo cuando hay cola acumulada delante del jugador
const FILLS_WAITING = 64;
function convertStep(dim, job, budget) {
    const x0 = job.cx * 16, z0 = job.cz * 16, x1 = x0 + 15, z1 = z0 + 15;
    while (budget > 0) {
        const { yFrom, yTo, map } = PHASES[job.phase];
        if (job.pair >= map.length) {
            job.phase++; job.pair = 0; job.y = PHASES[job.phase]?.yFrom ?? 0;
            // Superficie primero: tras troncos (fase 2) se aplaza lo profundo
            // (piedra/deepslate) para que el frente visible avance 6 chunks
            // por delante; lo profundo se completa despues, sin prisa.
            if (job.phase === 3 && !job.deep) { job.deep = true; return { done: false, defer: true, budget }; }
            if (job.phase >= PHASES.length) {
                fill(dim, x0, -64, z0, x0, -64, z0, MARKER);
                return { done: true, budget };
            }
            continue;
        }
        const [from, to] = map[job.pair];
        if (from !== to) {
            cmd(dim, `fill ${x0} ${job.y} ${z0} ${x1} ${Math.min(job.y + 127, yTo)} ${z1} ${to} [] replace ${from}`);
            budget--;
        }
        job.y += 128;
        if (job.y > yTo) { job.pair++; job.y = yFrom; }
    }
    return { done: false, budget };
}

function cleanItems(dim, cx, cz) {
    // Todas las alturas: antes solo cerca de y=72 y un item en montana o
    // cueva quedaba volando. Red de seguridad tras quitar la vegetacion.
    for (const y of [-32, 32, 96, 160, 224, 288]) {
        try {
            for (const e of dim.getEntities({ type: "minecraft:item", location: { x: cx * 16 + 8, y, z: cz * 16 + 8 }, maxDistance: 48 }))
                if (Math.floor(e.location.x / 16) === cx && Math.floor(e.location.z / 16) === cz) e.remove();
        } catch { }
    }
}
function queueAround(dim, loc, radiusChunks) {
    const pcx = Math.floor(loc.x / 16), pcz = Math.floor(loc.z / 16);
    for (let dist = 0; dist <= radiusChunks; dist++)
        for (let dx = -dist; dx <= dist; dx++)
            for (let dz = -dist; dz <= dist; dz++) {
                if (Math.max(Math.abs(dx), Math.abs(dz)) !== dist) continue;
                const cx = pcx + dx, cz = pcz + dz, k = key(cx, cz);
                if (!chunkInside(cx, cz)) continue;
                if (converted.has(k) || queued.has(k)) continue;
                if (!loaded(dim, cx * 16 + 8, 64, cz * 16 + 8)) continue;
                if (isConverted(dim, cx, cz)) continue;
                queued.add(k);
                queue.push({ cx, cz, phase: 0, pair: 0, y: PHASES[0].yFrom, priority: dist });
            }
}
// v10.6: la prioridad vieja era el fallo. Cada trabajo guardaba la distancia
// de cuando se encolo (cerca del spawn = prioridad baja para siempre), asi
// que al alejarse la cola seguia convirtiendo chunks de atras y el frente
// nuevo quedaba al final: frontera recta convertido/normal que no avanzaba.
// Ahora en cada escaneo se poda lo que quedo lejos de todo jugador (se
// reencolara si vuelve) y se reordena por distancia ACTUAL al jugador.
function refreshQueue(centers) {
    if (centers.length === 0) return;
    for (let i = queue.length - 1; i >= 0; i--) {
        const job = queue[i];
        let best = 99, score = 999;
        for (const c of centers) {
            const dx = job.cx - c.cx, dz = job.cz - c.cz;
            const dist = Math.max(Math.abs(dx), Math.abs(dz));
            best = Math.min(best, dist);
            let sc;
            if (c.dirx || c.dirz) {
                // En movimiento manda el frente: primero el anillo de 4-6
                // chunks por delante (tras la niebla), luego los laterales,
                // y lo de detras al final. Antes ganaba lo mas cercano y la
                // conversion se veia casi al llegar al chunk.
                const ahead = dx * c.dirx + dz * c.dirz;
                const lateral = Math.abs(dx * c.dirz - dz * c.dirx);
                sc = -ahead * 3 + lateral * 2 + Math.abs(dist - 5);
            } else sc = dist; // quieto: rellenar el radio de dentro afuera
            score = Math.min(score, sc);
        }
        job.priority = score + (job.deep ? 60 : 0); // lo profundo, despues de la superficie
        const keepRadius = waiting.size > 0 ? SPAWN_CHUNKS + 2 : CONVERT_CHUNKS + 2;
        if (best > keepRadius && job.phase === 0 && job.pair === 0) {
            queued.delete(key(job.cx, job.cz));
            queue.splice(i, 1);
        }
    }
    queue.sort((a, b) => (a.priority ?? 99) - (b.priority ?? 99));
}

const LIQUIDS = new Set(["minecraft:water", "minecraft:flowing_water", "minecraft:lava", "minecraft:flowing_lava"]);
// Escanea la columna real: getTopmostBlock puede dar el fondo del oceano y
// la plaza quedaba BAJO el agua (bug v10). Si la superficie es agua/lava,
// la plataforma va ENCIMA del liquido; si es tierra firme, sobre el suelo.
function findSpawnY(dim) {
    let liquidY = undefined;
    for (let y = 319; y >= -64; y--) {
        let block;
        try { block = dim.getBlock({ x: CX, y, z: CZ }); } catch { break; }
        if (!block || block.typeId === "minecraft:air") continue;
        if (LIQUIDS.has(block.typeId)) { if (liquidY === undefined) liquidY = y; continue; }
        // Primer solido: si habia liquido encima, plataforma sobre el liquido.
        spawnY = liquidY !== undefined ? liquidY + 2 : y + 1;
        return spawnY = Math.min(300, Math.max(10, spawnY));
    }
    if (liquidY !== undefined) spawnY = liquidY + 2;
    return spawnY;
}
function buildSpawn(dim) {
    if (!loaded(dim, CX, 64, CZ)) return;
    const y = findSpawnY(dim);
    fill(dim, CX - 8, y - 1, CZ - 8, CX + 8, y - 1, CZ + 8, C("stone"));
    fill(dim, CX - 8, y, CZ - 8, CX + 8, y + 8, CZ + 8, "minecraft:air");
    for (const dx of [-3, 3])
        fill(dim, CX + dx, y, CZ - 6, CX + dx, y + 5, CZ - 6, C("deepslate"));
    fill(dim, CX - 3, y + 6, CZ - 6, CX + 3, y + 6, CZ - 6, C("deepslate"));
    try {
        const near = dim.getEntities({ type: PAINTING, location: { x: CX, y: y + 2, z: CZ - 5 }, maxDistance: 6 });
        if (near.length === 0) {
            const p = dim.spawnEntity(PAINTING, { x: CX + 0.5, y, z: CZ - 5.4 });
            p.setRotation({ x: 0, y: 0 });
            p.nameTag = "Volver";
        }
    } catch { }
}
function spawnProgress(dim, radius = SPAWN_CHUNKS) {
    const pcx = Math.floor(CX / 16), pcz = Math.floor(CZ / 16);
    let done = 0, total = 0;
    for (let dx = -radius; dx <= radius; dx++)
        for (let dz = -radius; dz <= radius; dz++) {
            total++;
            if (isConverted(dim, pcx + dx, pcz + dz)) done++;
        }
    return { done, total, ready: done === total };
}
const spawnReady = (dim) => spawnProgress(dim).ready;
function arrive(player, dim) {
    buildSpawn(dim);
    player.teleport({ x: CX + 0.5, y: spawnY + 1, z: CZ + 0.5 }, { dimension: dim });
    fogged.delete(player.id); setFog(player, true);
    system.runTimeout(() => { fogged.delete(player.id); setFog(player, inZone(player.location)); }, 20);
    player.sendMessage("§d✦ Dimension de Cristal ✦ §7Click derecho al cuadro del arco para volver.");
}
function travel(player) {
    const now = system.currentTick;
    if (now - (cooldowns.get(player.id) ?? -100) < 40) return;
    cooldowns.set(player.id, now);
    if (inZone(player.location)) {
        const x = player.getDynamicProperty("or_crystal_return_x");
        if (x === undefined) { player.sendMessage("§dNo hay posicion de vuelta guardada."); return; }
        const dimId = player.getDynamicProperty("or_crystal_return_dim") ?? "minecraft:overworld";
        player.teleport(
            { x, y: player.getDynamicProperty("or_crystal_return_y"), z: player.getDynamicProperty("or_crystal_return_z") },
            { dimension: world.getDimension(dimId) });
        setFog(player, false);
        dropTicking(world.getDimension("minecraft:overworld"));
        player.sendMessage("§dHas vuelto de la Dimension de Cristal.");
        return;
    }
    player.setDynamicProperty("or_crystal_return_x", player.location.x);
    player.setDynamicProperty("or_crystal_return_y", player.location.y);
    player.setDynamicProperty("or_crystal_return_z", player.location.z);
    player.setDynamicProperty("or_crystal_return_dim", player.dimension.id);
    const dim = world.getDimension("minecraft:overworld");
    ensureTicking(dim, { x: CX, z: CZ });
    queueAround(dim, { x: CX, z: CZ }, SPAWN_CHUNKS);
    if (spawnReady(dim)) { arrive(player, dim); return; }
    waiting.set(player.id, { since: system.currentTick, shown: -1 });
    const p = spawnProgress(dim);
    player.sendMessage(`§d✦ Generando la Dimension de Cristal... §7${p.done}/${p.total} chunks. Como el Nether: al llegar, el terreno ya estara listo.`);
}
function placePainting(event) {
    const player = event.source;
    if (!player || player.typeId !== "minecraft:player") return;
    const block = event.block, face = event.blockFace ?? "North";
    let f;
    if (face === "North") f = { n: [0, 0, -1], yaw: 180 };
    else if (face === "South") f = { n: [0, 0, 1], yaw: 0 };
    else if (face === "East") f = { n: [1, 0, 0], yaw: -90 };
    else if (face === "West") f = { n: [-1, 0, 0], yaw: 90 };
    if (!f) { player.sendMessage("§dEl cuadro va en una pared: click derecho sobre el bloque central."); return; }
    const loc = {
        x: block.location.x + 0.5 + f.n[0] * 0.55,
        y: block.location.y - 1,
        z: block.location.z + 0.5 + f.n[2] * 0.55
    };
    system.run(() => {
        const p = player.dimension.spawnEntity(PAINTING, loc);
        p.setRotation({ x: 0, y: f.yaw });
        if (String(player.getGameMode()).toLowerCase() !== "creative") {
            const inv = player.getComponent("minecraft:inventory")?.container;
            const slot = player.selectedSlotIndex, item = inv?.getItem(slot);
            if (item?.typeId === "orespawn:crystal_painting") {
                if (item.amount <= 1) inv.setItem(slot, undefined);
                else { item.amount -= 1; inv.setItem(slot, item); }
            }
        }
        player.sendMessage("§dCuadro colocado. §7Click derecho para viajar; agachado + click derecho para recogerlo.");
    });
}

export function initializeCrystalDimension() {
    system.beforeEvents.startup.subscribe((event) => {
        event.itemComponentRegistry.registerCustomComponent(
            "orespawn:crystal_painting_use", { onUseOn: placePainting });
    });
    world.afterEvents.playerInteractWithEntity.subscribe((event) => {
        if (event.target?.typeId !== PAINTING) return;
        const player = event.player;
        if (player.isSneaking && !inZone(player.location)) {
            event.target.remove();
            player.dimension.spawnItem(new ItemStack("orespawn:crystal_painting", 1), player.location);
            return;
        }
        travel(player);
    });
    world.afterEvents.playerSpawn.subscribe((event) => { fogged.delete(event.player.id); setFog(event.player, inZone(event.player.location)); });
    let scan = 0;
    system.runInterval(() => {
        const dim = world.getDimension("minecraft:overworld");
        if (++scan >= (waiting.size > 0 ? 10 : SCAN_TICKS)) {
            scan = 0;
            const centers = [];
            for (const player of world.getAllPlayers()) {
                const inside = inZone(player.location);
                setFog(player, inside, inside);
                if (!inside) continue;
                ensureTicking(dim, player.location);
                // Sin puerta por cambio de chunk: un chunk que carga un
                // segundo despues de cruzar la frontera antes no entraba
                // en cola hasta cruzar el siguiente chunk o vaciar la cola.
                queueAround(dim, player.location, CONVERT_CHUNKS);
                const prev = lastPos.get(player.id);
                lastPos.set(player.id, { x: player.location.x, z: player.location.z });
                let dirx = 0, dirz = 0;
                if (prev) {
                    const vx = player.location.x - prev.x, vz = player.location.z - prev.z;
                    const len = Math.hypot(vx, vz);
                    if (len > 0.5) { dirx = vx / len; dirz = vz / len; }
                }
                centers.push({ cx: Math.floor(player.location.x / 16), cz: Math.floor(player.location.z / 16), dirx, dirz });
            }
            if (waiting.size > 0)
                centers.push({ cx: Math.floor(CX / 16), cz: Math.floor(CZ / 16) });
            refreshQueue(centers);
            if (waiting.size > 0) {
                ensureTicking(dim, { x: CX, z: CZ });
                queueAround(dim, { x: CX, z: CZ }, SPAWN_CHUNKS);
                const prog = spawnProgress(dim);
                const pct = Math.floor(prog.done * 100 / prog.total);
                for (const [id, w] of [...waiting]) {
                    const player = world.getAllPlayers().find((p) => p.id === id);
                    if (!player) { waiting.delete(id); continue; }
                    // Seguridad: si un chunk lejano nunca carga (PC lento),
                    // a los 90 s se viaja con el centro listo y el resto
                    // sigue convirtiendose en segundo plano.
                    const fallback = system.currentTick - w.since > 1800 && spawnProgress(dim, 1).ready;
                    if (prog.ready || fallback) {
                        waiting.delete(id);
                        if (!inZone(player.location)) arrive(player, dim);
                    } else if (pct !== w.shown) {
                        w.shown = pct;
                        try { player.onScreenDisplay.setActionBar(`§d✦ Dimension de Cristal §7generando terreno... §f${pct}% §7(${prog.done}/${prog.total} chunks)`); } catch { }
                    }
                }
            }
        }
        // Presupuesto de fill por tick: el trabajo se reparte y ningun
        // tick carga con una fase entera.
        let budget = waiting.size > 0 ? FILLS_WAITING : (queue.length > 8 ? FILLS_BACKLOG : FILLS_PER_TICK);
        while (budget > 0 && queue.length > 0) {
            const job = queue[0], k = key(job.cx, job.cz);
            if (!loaded(dim, job.cx * 16 + 8, 64, job.cz * 16 + 8)) {
                queue.shift(); queued.delete(k); // se reencola en el siguiente escaneo
                continue;
            }
            let result;
            try { result = convertStep(dim, job, budget); } catch { result = { done: true, budget: 0 }; }
            budget = result.budget;
            if (result.defer) {
                queue.shift(); queue.push(job); // superficie lista; lo profundo va detras
                cleanItems(dim, job.cx, job.cz);
                system.runTimeout(() => cleanItems(dim, job.cx, job.cz), 20);
            } else if (result.done) {
                queue.shift(); queued.delete(k); converted.add(k);
                cleanItems(dim, job.cx, job.cz);
                system.runTimeout(() => cleanItems(dim, job.cx, job.cz), 20);
            }
        }
    }, 1);
    system.runInterval(() => {
        for (const player of world.getAllPlayers()) {
            if (!inZone(player.location)) continue;
            // Fase A: aun sin mobs propios; los naturales se retiran
            // (la poblacion Crystal llega en la seccion F).
            let nearby = [];
            try { nearby = player.dimension.getEntities({ location: player.location, maxDistance: 48 }); } catch { }
            for (const e of nearby) {
                if (e.typeId === "minecraft:player" || e.typeId === PAINTING || e.typeId === "minecraft:item" || e.typeId === "minecraft:villager" || e.typeId === "minecraft:villager_v2" || e.typeId === "minecraft:iron_golem" || e.typeId === "minecraft:wandering_trader") continue;
                try { e.remove(); } catch { }
            }
            const dx = player.location.x - CX, dz = player.location.z - CZ;
            if (Math.abs(dx) > RADIUS - 2 || Math.abs(dz) > RADIUS - 2)
                player.teleport(
                    { x: CX + Math.max(-RADIUS + 4, Math.min(RADIUS - 4, dx)),
                      y: Math.max(player.location.y, spawnY + 1),
                      z: CZ + Math.max(-RADIUS + 4, Math.min(RADIUS - 4, dz)) },
                    { dimension: player.dimension });
        }
    }, 200);
    console.warn("[Orespawn] Crystal Dimension Seccion B/C v10.7 inicializada: conversion 6 chunks por delante tras la niebla, superficie primero, vegetacion sin drops, preconversion 9x9.");
}
