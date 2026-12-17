import { system, EntityDamageCause } from "@minecraft/server";
import { getEntityRelation } from "../entityRelations.js";
import { trySpendSwordMana } from "./manaCosts.js";

// Aguamarina = agua (spec Cristian 2026-12-17):
// Pasiva: cada golpe empuja al enemigo con una ola.
// Activa Estalactita: dispara una estalactita de hielo
// recta hacia donde apunta, 10 de mana cada una
// (excepcion al coste tier 3 de 30), enfriamiento 5 s.
const AQUA = {
    waveKnockback: 1.3,
    waveLift: 0.35,
    spikeDamage: 5, // pedido Cristian 2026-12-17
    spikeSpeed: 1.0,      // bloques por tick
    spikeRange: 40,
    cooldown: 100         // 5 s
};
const cooldowns = new Map();
const spikes = [];

function isEnemy(e) {
    if (!e?.isValid) return false;
    const r = getEntityRelation(e);
    if (r === "hostile" || r === "boss") return true;
    // Los mobs enemigos nuevos usan familia orespawn_enemy /
    // monster y entityRelations aun no los clasifica hostiles.
    try {
        const f = e.getComponent("minecraft:type_family")?.getTypeFamilies() ?? [];
        if (f.includes("orespawn_ruby_ally") || f.includes("ruby_mobs")) return false;
        return f.includes("orespawn_enemy") || f.includes("monster");
    } catch { return false; }
}
// Colision segmento->caja expandida (slab test): el tramo que
// recorre la punta en este paso contra el cuerpo completo.
function segmentHitsBox(a, b, min, max) {
    let t0 = 0, t1 = 1;
    for (const axis of ["x", "y", "z"]) {
        const d = b[axis] - a[axis];
        if (Math.abs(d) < 1e-9) {
            if (a[axis] < min[axis] || a[axis] > max[axis]) return false;
        } else {
            let ta = (min[axis] - a[axis]) / d;
            let tb = (max[axis] - a[axis]) / d;
            if (ta > tb) [ta, tb] = [tb, ta];
            t0 = Math.max(t0, ta); t1 = Math.min(t1, tb);
            if (t0 > t1) return false;
        }
    }
    return true;
}
function spikeRotation(dir) {
    // La punta de la geometria mira a -Z (frente de la entidad
    // en Bedrock); con este yaw/pitch queda hacia adelante.
    return {
        x: -Math.asin(Math.max(-1, Math.min(1, dir.y))) * 180 / Math.PI,
        y: Math.atan2(-dir.x, dir.z) * 180 / Math.PI
    };
}
function splash(dimension, loc, n = 10) {
    for (let i = 0; i < n; i++) {
        try {
            dimension.spawnParticle("minecraft:basic_bubble_particle", {
                x: loc.x + (Math.random() - 0.5) * 1.2,
                y: loc.y + Math.random() * 1.2,
                z: loc.z + (Math.random() - 0.5) * 1.2
            });
        } catch {}
    }
}
function handleHit(event) {
    const player = event.attackingEntity;
    const target = event.hitEntity;
    if (player?.typeId !== "minecraft:player" || !isEnemy(target)) return;
    if (event.hadEffect === false) return;
    // Pasiva: ola que empuja lejos del jugador.
    let dx = target.location.x - player.location.x;
    let dz = target.location.z - player.location.z;
    const len = Math.hypot(dx, dz) || 1;
    dx /= len; dz /= len;
    try {
        target.applyKnockback(
            { x: dx * AQUA.waveKnockback, z: dz * AQUA.waveKnockback },
            AQUA.waveLift
        );
    } catch {}
    splash(target.dimension, target.location, 14);
}
function tickSpikes() {
    for (let i = spikes.length - 1; i >= 0; i--) {
        const s = spikes[i];
        let dead = false;
        // Enemigos de la dimension una vez por tick. Antes se
        // consultaba getEntities({location, maxDistance}) en cada
        // paso y el impacto no se registraba en el juego; ahora
        // se filtra por distancia a mano, sin depender de eso.
        let enemies = [];
        try {
            enemies = s.dimension.getEntities().filter(e =>
                e.id !== s.entity?.id && e.id !== s.owner?.id && isEnemy(e) &&
                Math.hypot(e.location.x - s.pos.x, e.location.y - s.pos.y, e.location.z - s.pos.z) < 6);
        } catch {}
        for (let step = 0; step < 4 && !dead; step++) {
            const prev = { ...s.pos };
            s.pos.x += s.dir.x * AQUA.spikeSpeed / 4;
            s.pos.y += s.dir.y * AQUA.spikeSpeed / 4;
            s.pos.z += s.dir.z * AQUA.spikeSpeed / 4;
            s.travelled += AQUA.spikeSpeed / 4;
            try {
                s.dimension.spawnParticle("minecraft:snowflake_particle", { ...s.pos });
                s.dimension.spawnParticle("minecraft:basic_bubble_particle", { ...s.pos });
            } catch {}
            for (const e of enemies) {
                if (!e.isValid) continue;
                let w = 0.6, h = 1.8;
                try {
                    const cb = e.getComponent("minecraft:collision_box");
                    if (cb?.width) w = cb.width;
                    if (cb?.height) h = cb.height;
                } catch {}
                const r = w / 2 + 0.45; // margen generoso de impacto
                const min = { x: e.location.x - r, y: e.location.y - 0.25, z: e.location.z - r };
                const max = { x: e.location.x + r, y: e.location.y + h + 0.35, z: e.location.z + r };
                if (!segmentHitsBox(prev, s.pos, min, max)) continue;
                let applied = false;
                try {
                    applied = e.applyDamage(AQUA.spikeDamage, {
                        cause: EntityDamageCause.projectile,
                        damagingEntity: s.owner?.isValid ? s.owner : undefined
                    });
                } catch {}
                if (!applied) {
                    // Respaldo sin causa: garantiza los 5 de dano.
                    try { applied = e.applyDamage(AQUA.spikeDamage); } catch {}
                }
                try { e.addEffect("slowness", 60, { amplifier: 1, showParticles: true }); } catch {}
                console.warn(`[Orespawn Opalo] Estalactita impacto ${e.typeId}, dano aplicado: ${applied}`);
                splash(s.dimension, e.location, 18);
                dead = true;
                break;
            }
            if (!dead) {
                try {
                    const block = s.dimension.getBlock({
                        x: Math.floor(s.pos.x),
                        y: Math.floor(s.pos.y),
                        z: Math.floor(s.pos.z)
                    });
                    if (block && !block.isAir && !block.isLiquid) dead = true;
                } catch {}
            }
            if (s.travelled >= AQUA.spikeRange) dead = true;
        }
        if (!dead && s.entity?.isValid) {
            try {
                s.entity.teleport({ ...s.pos }, { rotation: spikeRotation(s.dir) });
            } catch {}
        }
        if (dead) {
            try { if (s.entity?.isValid) s.entity.remove(); } catch {}
            spikes.splice(i, 1);
        }
    }
}
let loopStarted = false;
function ensureLoop() {
    if (loopStarted) return;
    loopStarted = true;
    system.runInterval(tickSpikes, 1);
}
function handleUse(event) {
    const player = event.source;
    if (player?.typeId !== "minecraft:player") return;
    const now = system.currentTick;
    const readyAt = cooldowns.get(player.id) ?? 0;
    if (now < readyAt) {
        player.sendMessage(`§bEstalactita estará lista en ${Math.ceil((readyAt - now) / 20)} segundos.`);
        return;
    }
    if (!trySpendSwordMana(player, "orespawn:aquamarine_sword", "Estalactita")) return;
    ensureLoop();
    const head = player.getHeadLocation();
    const dir = player.getViewDirection();
    const start = { x: head.x + dir.x * 0.8, y: head.y + dir.y * 0.8 - 0.1, z: head.z + dir.z * 0.8 };
    // Entidad visible: antes solo eran particulas y no se veia salir.
    let spikeEntity;
    try {
        spikeEntity = player.dimension.spawnEntity("orespawn:estalactita_aguamarina", start);
        spikeEntity.teleport({ ...start }, { rotation: spikeRotation(dir) });
    } catch {}
    spikes.push({
        owner: player,
        entity: spikeEntity,
        dimension: player.dimension,
        pos: start,
        dir: { ...dir },
        travelled: 0
    });
    cooldowns.set(player.id, now + AQUA.cooldown);
}
export function registerAquamarineSwordAbilities(registry) {
    registry.registerCustomComponent("orespawn:aquamarine_sword_abilities", {
        onUse: handleUse,
        onHitEntity: handleHit
    });
    console.warn("[Orespawn] Habilidades de Aguamarina registradas: ola que empuja, estalactita v4 colision por segmento, 5 de dano, 10 de mana cada 5 s.");
}
