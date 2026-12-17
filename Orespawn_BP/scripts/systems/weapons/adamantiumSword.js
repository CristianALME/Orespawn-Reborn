import { system } from "@minecraft/server";
import { getEntityRelation } from "../entityRelations.js";
import { getMana, getMaxMana, restoreMana } from "../mana/manaCore.js";
import { trySpendSwordMana } from "./manaCosts.js";

// Adamantium = mana. Espejo azul de Cuarzo Rosa
// (spec de Cristian, 2026-12-17: "exactamente igual
// que la de cuarzo rosa pero con mana y con todo azul").
// Cuarzo: +1 vida/golpe, nube radio 2 que sigue 20 s,
// +1 vida/s dentro, Absorcion I 10 s al salir.
// Espejo en mana, escalado x2 porque la reserva de
// mana (100+) es mucho mayor que la de vida (20) y la
// activa cuesta 40 (tier 4): con +1 seria invisible.
// Pasiva: CADA golpe a un enemigo recupera 2 de mana.
// Activa Nube Azul (40 mana, enfriamiento 45 s, igual
// que Cuarzo): nube azul radio 2 que LO SIGUE 20 s y
// regenera 2 de mana/s a el y a jugadores aliados
// dentro (Ruby/guerreros no tienen mana).
// Al salir (o al acabarse estando dentro): Absorcion
// de mana 10 s = +1 de mana/s extra durante 10 s.
const ADAM = {
    passiveMana: 2,
    cloudRadius: 2,
    cloudTicks: 400,        // 20 s
    cloudManaPerSecond: 2,
    absorptionTicks: 200,   // 10 s tras salir
    absorptionManaPerSecond: 1,
    cooldown: 900           // 45 s, igual que Cuarzo
};
const cooldowns = new Map();
const clouds = [];
const absorptions = new Map(); // playerId -> {player, endsAt, nextAt}

function isEnemy(e) {
    if (!e?.isValid) return false;
    const r = getEntityRelation(e);
    return r === "hostile" || r === "boss";
}
function isAllyPlayer(e) {
    return e?.isValid && e.typeId === "minecraft:player"
        && getEntityRelation(e) === "ally";
}
function giveMana(player, amount) {
    try {
        const before = getMana(player);
        if (before >= getMaxMana(player)) return 0;
        restoreMana(player, amount);
        return getMana(player) - before;
    } catch {
        return 0;
    }
}
function orbs(entity, n = 2) {
    for (let i = 0; i < n; i++) {
        try {
            entity.dimension.spawnParticle("orespawn:orbe_azul_pequeno", {
                x: entity.location.x + (Math.random() - 0.5),
                y: entity.location.y + 0.25 + Math.random() * 0.4,
                z: entity.location.z + (Math.random() - 0.5)
            });
        } catch {}
    }
}
function grantAbsorption(player) {
    if (!isAllyPlayer(player)) return;
    const now = system.currentTick;
    absorptions.set(player.id, {
        player,
        endsAt: now + ADAM.absorptionTicks,
        nextAt: now + 20
    });
    orbs(player, 3);
}
function tickAbsorptions() {
    const now = system.currentTick;
    for (const [id, buff] of absorptions) {
        if (!buff.player?.isValid || now >= buff.endsAt) {
            absorptions.delete(id);
            continue;
        }
        if (now >= buff.nextAt) {
            if (giveMana(buff.player, ADAM.absorptionManaPerSecond) > 0) {
                orbs(buff.player, 1);
            }
            buff.nextAt = now + 20;
        }
    }
}
function insideCloud(cloud, entity) {
    if (!entity?.isValid) return false;
    if (entity.dimension.id !== cloud.dimensionId) return false;
    const dx = entity.location.x - cloud.center.x;
    const dy = entity.location.y - cloud.center.y;
    const dz = entity.location.z - cloud.center.z;
    return dx * dx + dz * dz <= ADAM.cloudRadius * ADAM.cloudRadius
        && Math.abs(dy) <= 3;
}
function drawCloud(cloud) {
    // Mismo dibujo que la nube rosa: anillo de 12
    // particulas pequenas a altura del bloque 1
    // marcando el borde (radio 2), girando, mas 3
    // dentro. Todo azul.
    const spin = (system.currentTick % 40) / 40 * Math.PI * 2;
    for (let i = 0; i < 12; i++) {
        const a = spin + (i / 12) * Math.PI * 2;
        const x = cloud.center.x + Math.cos(a) * ADAM.cloudRadius;
        const z = cloud.center.z + Math.sin(a) * ADAM.cloudRadius;
        try {
            cloud.dimension.spawnParticle("orespawn:orbe_azul_pequeno", {
                x, y: cloud.center.y + 0.3, z
            });
        } catch {}
    }
    for (let i = 0; i < 3; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = Math.sqrt(Math.random()) * ADAM.cloudRadius;
        try {
            cloud.dimension.spawnParticle("orespawn:orbe_azul_pequeno", {
                x: cloud.center.x + Math.cos(a) * r,
                y: cloud.center.y + 0.15 + Math.random() * 0.45,
                z: cloud.center.z + Math.sin(a) * r
            });
        } catch {}
    }
}
function tickClouds() {
    const now = system.currentTick;
    tickAbsorptions();
    for (let i = clouds.length - 1; i >= 0; i--) {
        const cloud = clouds[i];
        const expired = now >= cloud.endsAt;
        if (!expired && cloud.owner?.isValid) {
            cloud.center = { ...cloud.owner.location };
            cloud.dimension = cloud.owner.dimension;
            cloud.dimensionId = cloud.owner.dimension.id;
        }

        let nearby = [];
        try {
            nearby = cloud.dimension.getEntities({
                location: cloud.center,
                maxDistance: ADAM.cloudRadius + 2
            });
        } catch {}

        const insideNow = new Map();
        if (!expired) {
            for (const entity of nearby) {
                if (!isAllyPlayer(entity) || !insideCloud(cloud, entity)) continue;
                insideNow.set(entity.id, entity);
                if (now >= cloud.nextManaAt
                    && giveMana(entity, ADAM.cloudManaPerSecond) > 0) {
                    orbs(entity, 1);
                }
            }
            drawCloud(cloud);
            if (now >= cloud.nextManaAt) cloud.nextManaAt = now + 20;
        }

        for (const [id, entity] of cloud.inside) {
            if (!insideNow.has(id)) grantAbsorption(entity);
        }
        cloud.inside = insideNow;

        if (expired) clouds.splice(i, 1);
    }
}
let cloudLoopStarted = false;
function ensureCloudLoop() {
    if (cloudLoopStarted) return;
    cloudLoopStarted = true;
    system.runInterval(tickClouds, 5);
}
function handleHit(event) {
    const player = event.attackingEntity;
    const target = event.hitEntity;
    if (player?.typeId !== "minecraft:player" || !isEnemy(target)) return;
    if (event.hadEffect === false) return;
    // Pasiva: cada golpe recupera 2 de mana.
    if (giveMana(player, ADAM.passiveMana) > 0) orbs(player, 2);
}
function handleUse(event) {
    const player = event.source;
    if (player?.typeId !== "minecraft:player") return;
    const now = system.currentTick;
    const readyAt = cooldowns.get(player.id) ?? 0;
    if (now < readyAt) {
        player.sendMessage(`§9Nube Azul estará lista en ${Math.ceil((readyAt - now) / 20)} segundos.`);
        return;
    }
    if (!trySpendSwordMana(player, "orespawn:adamantium_sword", "Nube Azul")) return;
    ensureCloudLoop();
    const cloud = {
        owner: player,
        dimension: player.dimension,
        dimensionId: player.dimension.id,
        center: { ...player.location },
        endsAt: now + ADAM.cloudTicks,
        nextManaAt: now,
        inside: new Map()
    };
    clouds.push(cloud);
    drawCloud(cloud);
    cooldowns.set(player.id, now + ADAM.cooldown);
    player.sendMessage("§9✦ ¡NUBE AZUL! Te sigue 20 s y regenera maná a tus aliados cerca; al acabarse, absorción de maná 10 s.");
}
export function registerAdamantiumSwordAbilities(registry) {
    registry.registerCustomComponent("orespawn:adamantium_sword_abilities", {
        onUse: handleUse,
        onHitEntity: handleHit
    });
    console.warn("[Orespawn] Habilidades de Adamantium registradas: +2 mana por golpe, nube azul radio 2 que te sigue 20 s regenerando mana, absorcion de mana 10 s al salir.");
}
