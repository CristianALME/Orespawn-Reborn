import { system } from "@minecraft/server";
import { getEntityRelation } from "../entityRelations.js";
import { trySpendSwordMana } from "./manaCosts.js";

// Cuarzo Rosa = vida. Spec de Cristian (2026-12-17):
// Pasiva: CADA golpe a un enemigo recupera 1 de vida.
// Activa Nube Rosa (15 mana, enfriamiento 45 s): nube
// rosada de 2 bloques de radio con el jugador en el
// centro; la nube LO SIGUE mientras dura (20 s) y cura
// 1 de vida por segundo a el y a sus aliados dentro.
// Al salir de la nube (o al acabarse estando dentro),
// Absorcion I durante 10 s.
const ROSE = {
    passiveHeal: 1,
    cloudRadius: 2,
    cloudTicks: 400,        // 20 s
    cloudHealPerSecond: 1,
    absorptionTicks: 200,   // 10 s tras salir
    cooldown: 900           // 45 s
};
const cooldowns = new Map();
const clouds = [];

function isEnemy(e) {
    if (!e?.isValid) return false;
    const r = getEntityRelation(e);
    return r === "hostile" || r === "boss";
}
function isAlly(e) {
    // Jugadores, Ruby y guerreros de Opalo (familia
    // orespawn_ruby_ally): relacion "ally".
    return e?.isValid && getEntityRelation(e) === "ally";
}
function heal(entity, amount) {
    try {
        const h = entity.getComponent("minecraft:health");
        if (!h) return 0;
        const before = h.currentValue;
        h.setCurrentValue(Math.min(h.effectiveMax, before + amount));
        return h.currentValue - before;
    } catch {
        return 0;
    }
}
function hearts(entity, n = 2) {
    for (let i = 0; i < n; i++) {
        try {
            entity.dimension.spawnParticle("orespawn:corazon_rosa_pequeno", {
                x: entity.location.x + (Math.random() - 0.5),
                y: entity.location.y + 0.25 + Math.random() * 0.4,
                z: entity.location.z + (Math.random() - 0.5)
            });
        } catch {}
    }
}
function grantAbsorption(entity) {
    try {
        entity.addEffect("absorption", ROSE.absorptionTicks, {
            amplifier: 0,
            showParticles: true
        });
    } catch {}
}
function insideCloud(cloud, entity) {
    if (!entity?.isValid) return false;
    if (entity.dimension.id !== cloud.dimensionId) return false;
    const dx = entity.location.x - cloud.center.x;
    const dy = entity.location.y - cloud.center.y;
    const dz = entity.location.z - cloud.center.z;
    return dx * dx + dz * dz <= ROSE.cloudRadius * ROSE.cloudRadius
        && Math.abs(dy) <= 3;
}
function drawCloud(cloud) {
    // Nube rosada bien visible: anillo denso de corazones
    // marcando el borde exacto (radio 2) a dos alturas,
    // girando, mas corazones flotando dentro del area.
    const spin = (system.currentTick % 40) / 40 * Math.PI * 2;
    for (let i = 0; i < 12; i++) {
        const a = spin + (i / 12) * Math.PI * 2;
        const x = cloud.center.x + Math.cos(a) * ROSE.cloudRadius;
        const z = cloud.center.z + Math.sin(a) * ROSE.cloudRadius;
        for (const dy of [0.3]) {
            try {
                cloud.dimension.spawnParticle("orespawn:corazon_rosa_pequeno", {
                    x, y: cloud.center.y + dy, z
                });
            } catch {}
        }
    }
    for (let i = 0; i < 3; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = Math.sqrt(Math.random()) * ROSE.cloudRadius;
        try {
            cloud.dimension.spawnParticle("orespawn:corazon_rosa_pequeno", {
                x: cloud.center.x + Math.cos(a) * r,
                y: cloud.center.y + 0.15 + Math.random() * 0.45,
                z: cloud.center.z + Math.sin(a) * r
            });
        } catch {}
    }
}
function tickClouds() {
    const now = system.currentTick;
    for (let i = clouds.length - 1; i >= 0; i--) {
        const cloud = clouds[i];
        const expired = now >= cloud.endsAt;
        // La nube persigue al jugador: su centro es el.
        if (!expired && cloud.owner?.isValid) {
            cloud.center = { ...cloud.owner.location };
            cloud.dimension = cloud.owner.dimension;
            cloud.dimensionId = cloud.owner.dimension.id;
        }

        let nearby = [];
        try {
            nearby = cloud.dimension.getEntities({
                location: cloud.center,
                maxDistance: ROSE.cloudRadius + 2
            });
        } catch {}

        const insideNow = new Map();
        if (!expired) {
            for (const entity of nearby) {
                if (!isAlly(entity) || !insideCloud(cloud, entity)) continue;
                insideNow.set(entity.id, entity);
                if (now >= cloud.nextHealAt && heal(entity, ROSE.cloudHealPerSecond) > 0) {
                    hearts(entity, 1);
                }
            }
            drawCloud(cloud);
            if (now >= cloud.nextHealAt) cloud.nextHealAt = now + 20;
        }

        // Quien estaba dentro y ya no esta (salio, o la nube
        // se acabo con el dentro): Absorcion 10 s.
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
    // Pasiva: cada golpe recupera 1 de vida.
    if (heal(player, ROSE.passiveHeal) > 0) hearts(player, 2);
}
function handleUse(event) {
    const player = event.source;
    if (player?.typeId !== "minecraft:player") return;
    const now = system.currentTick;
    const readyAt = cooldowns.get(player.id) ?? 0;
    if (now < readyAt) {
        player.sendMessage(`§dNube Rosa estará lista en ${Math.ceil((readyAt - now) / 20)} segundos.`);
        return;
    }
    if (!trySpendSwordMana(player, "orespawn:rose_quartz_sword", "Nube Rosa")) return;
    ensureCloudLoop();
    const cloud = {
        owner: player,
        dimension: player.dimension,
        dimensionId: player.dimension.id,
        center: { ...player.location },
        endsAt: now + ROSE.cloudTicks,
        nextHealAt: now,
        inside: new Map()
    };
    clouds.push(cloud);
    drawCloud(cloud);
    cooldowns.set(player.id, now + ROSE.cooldown);
    player.sendMessage("§d♥ ¡NUBE ROSA! Te sigue 20 s y cura a tus aliados cerca; al acabarse, absorción 10 s.");
}
export function registerRoseQuartzSwordAbilities(registry) {
    registry.registerCustomComponent("orespawn:rose_quartz_sword_abilities", {
        onUse: handleUse,
        onHitEntity: handleHit
    });
    console.warn("[Orespawn] Habilidades de Cuarzo Rosa v5 registradas: +1 vida por golpe, corazones pequenos al 50% y bajos, nube rosa radio 2 que te sigue 20 s.");
}
