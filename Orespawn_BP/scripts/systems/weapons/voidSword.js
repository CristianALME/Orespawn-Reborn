import { system, EntityDamageCause } from "@minecraft/server";
import { getEntityRelation } from "../entityRelations.js";
import { trySpendSwordMana } from "./manaCosts.js";

// Vacio = agujero negro (idea elegida por Cristian
// 2026-12-17, tier 5 legendario, 55 de mana):
// Pasiva Micro-singularidad (gratis): cada golpe tiene
//   50% de abrir una mini singularidad en el enemigo:
//   arrastra a los enemigos cercanos hacia el y le pone
//   Debilidad II 3 s. Agrupa la horda para rematarla.
// Activa Agujero Negro (55 de mana, enfriamiento 40 s):
//   clic derecho abre un vortice donde apuntas (hasta 24
//   bloques): durante 5 s succiona a los enemigos en 10
//   bloques girando en espiral hacia el centro; cuanto
//   mas cerca del centro, mas dano de aplastamiento
//   (2 lejos, 6 pegado al centro, cada medio segundo).
//   Al cerrarse implosiona: 14 de dano en 4 bloques y
//   lanza a los supervivientes por los aires.
//   Nunca toca al jugador, aliados, Ruby ni pasivos.
const VOID = {
    passiveChance: 0.5,
    passiveRadius: 6,
    aimRange: 24,
    holeRadius: 10,
    holeTicks: 100,        // 5 s
    crushFar: 2,           // dano cada 10 ticks lejos
    crushNear: 6,          // dano cada 10 ticks en el centro
    implosionDamage: 14,
    implosionRadius: 4,
    cooldown: 800          // 40 s
};
const cooldowns = new Map();
const holes = [];

function isEnemy(e) {
    if (!e?.isValid) return false;
    const r = getEntityRelation(e);
    if (r === "hostile" || r === "boss") return true;
    try {
        const f = e.getComponent("minecraft:type_family")?.getTypeFamilies() ?? [];
        if (f.includes("orespawn_ruby_ally") || f.includes("ruby_mobs")) return false;
        return f.includes("orespawn_enemy") || f.includes("monster");
    } catch { return false; }
}
function voidParticles(dimension, loc, n = 8, spread = 1.0) {
    for (let i = 0; i < n; i++) {
        try {
            dimension.spawnParticle("minecraft:basic_portal_particle", {
                x: loc.x + (Math.random() - 0.5) * spread,
                y: loc.y + Math.random() * spread,
                z: loc.z + (Math.random() - 0.5) * spread
            });
        } catch {}
    }
}
function damageEnemy(e, amount, owner) {
    let applied = false;
    try {
        applied = e.applyDamage(amount, {
            cause: EntityDamageCause.magic,
            damagingEntity: owner?.isValid ? owner : undefined
        });
    } catch {}
    if (!applied) {
        try { e.applyDamage(amount); } catch {}
    }
}
function enemiesNear(dimension, center, radius, excludeId) {
    try {
        return dimension.getEntities().filter(e =>
            e.id !== excludeId && isEnemy(e) &&
            Math.hypot(e.location.x - center.x, e.location.z - center.z) <= radius &&
            Math.abs(e.location.y - center.y) <= radius);
    } catch { return []; }
}

// =============================================
// PASIVA: MICRO-SINGULARIDAD
// =============================================
function handleHit(event) {
    const player = event.attackingEntity;
    const target = event.hitEntity;
    if (player?.typeId !== "minecraft:player" || !isEnemy(target)) return;
    if (event.hadEffect === false) return;
    if (Math.random() >= VOID.passiveChance) return;
    const center = { ...target.location };
    try {
        target.addEffect("weakness", 60, { amplifier: 1, showParticles: true });
    } catch {}
    // Arrastra a los enemigos cercanos hacia el golpeado.
    for (const e of enemiesNear(target.dimension, center, VOID.passiveRadius, player.id)) {
        if (e.id === target.id) continue;
        try {
            const dx = center.x - e.location.x;
            const dz = center.z - e.location.z;
            const len = Math.hypot(dx, dz) || 1;
            e.applyImpulse({ x: (dx / len) * 0.55, y: 0.25, z: (dz / len) * 0.55 });
        } catch {}
    }
    voidParticles(target.dimension, center, 16, 1.6);
}

// =============================================
// ACTIVA: AGUJERO NEGRO
// =============================================
function aimPoint(player) {
    try {
        const blockHit = player.getBlockFromViewDirection({ maxDistance: VOID.aimRange });
        if (blockHit?.faceLocation) {
            const p = blockHit.faceLocation;
            return { x: p.x, y: p.y + 1.2, z: p.z };
        }
    } catch {}
    const head = player.getHeadLocation();
    const dir = player.getViewDirection();
    return {
        x: head.x + dir.x * 10,
        y: head.y + dir.y * 10,
        z: head.z + dir.z * 10
    };
}
function tickHoles() {
    for (let i = holes.length - 1; i >= 0; i--) {
        const h = holes[i];
        h.ticksLeft--;
        const angle = system.currentTick * 0.6;
        // Disco de acrecion: anillos girando hacia el centro,
        // nucleo oscuro de humo en el medio.
        for (let ring = 0; ring < 3; ring++) {
            const radius = 3.6 - ring * 1.1;
            for (let k = 0; k < 8; k++) {
                const a = angle + k * (Math.PI / 4) + ring * 0.9;
                const pos = {
                    x: h.center.x + Math.cos(a) * radius,
                    y: h.center.y + Math.sin(angle * 0.7 + k) * 0.35,
                    z: h.center.z + Math.sin(a) * radius
                };
                try {
                    h.dimension.spawnParticle("minecraft:basic_portal_particle", pos);
                } catch {}
            }
        }
        for (let k = 0; k < 3; k++) {
            try {
                h.dimension.spawnParticle("minecraft:basic_smoke_particle", {
                    x: h.center.x + (Math.random() - 0.5) * 0.8,
                    y: h.center.y + (Math.random() - 0.5) * 0.8,
                    z: h.center.z + (Math.random() - 0.5) * 0.8
                });
            } catch {}
        }
        // Succion en espiral + aplastamiento segun cercania.
        for (const e of enemiesNear(h.dimension, h.center, VOID.holeRadius, h.owner?.id)) {
            try {
                const dx = h.center.x - e.location.x;
                const dy = h.center.y - (e.location.y + 0.9);
                const dz = h.center.z - e.location.z;
                const dist = Math.hypot(dx, dz) || 0.01;
                // Mas fuerza lejos (para que no escapen),
                // giro tangencial para la espiral.
                const pull = dist > 2 ? 0.34 : 0.12;
                const vx = e.getVelocity().x;
                const vz = e.getVelocity().z;
                e.applyImpulse({
                    x: (dx / dist) * pull + (-dz / dist) * 0.20 - vx * 0.18,
                    y: Math.max(-0.15, Math.min(0.30, dy * 0.14)),
                    z: (dz / dist) * pull + (dx / dist) * 0.20 - vz * 0.18
                });
                if (system.currentTick % 10 === 0) {
                    damageEnemy(e, dist <= 2.2 ? VOID.crushNear : VOID.crushFar, h.owner);
                }
            } catch {}
        }
        if (h.ticksLeft <= 0) {
            // Implosion final: dano en el centro y a volar.
            voidParticles(h.dimension, h.center, 40, 3.0);
            for (const e of enemiesNear(h.dimension, h.center, VOID.implosionRadius, h.owner?.id)) {
                try {
                    damageEnemy(e, VOID.implosionDamage, h.owner);
                    const dx = e.location.x - h.center.x;
                    const dz = e.location.z - h.center.z;
                    const len = Math.hypot(dx, dz) || 1;
                    e.applyImpulse({ x: (dx / len) * 0.7, y: 0.85, z: (dz / len) * 0.7 });
                } catch {}
            }
            try {
                h.dimension.playSound("random.explode", h.center, { volume: 0.7, pitch: 0.6 });
            } catch {}
            holes.splice(i, 1);
        }
    }
}
let loopStarted = false;
function ensureLoop() {
    if (loopStarted) return;
    loopStarted = true;
    system.runInterval(tickHoles, 1);
}
function handleUse(event) {
    const player = event.source;
    if (player?.typeId !== "minecraft:player") return;
    const now = system.currentTick;
    const readyAt = cooldowns.get(player.id) ?? 0;
    if (now < readyAt) {
        player.sendMessage(`§5Agujero Negro estará listo en ${Math.ceil((readyAt - now) / 20)} segundos.`);
        return;
    }
    if (!trySpendSwordMana(player, "orespawn:void_sword", "Agujero Negro")) return;
    ensureLoop();
    const center = aimPoint(player);
    holes.push({
        owner: player,
        dimension: player.dimension,
        center,
        ticksLeft: VOID.holeTicks
    });
    cooldowns.set(player.id, now + VOID.cooldown);
    voidParticles(player.dimension, center, 30, 2.4);
    try {
        player.dimension.playSound("mob.endermen.portal", center, { volume: 1.0, pitch: 0.5 });
    } catch {}
}
export function registerVoidSwordAbilities(registry) {
    registry.registerCustomComponent("orespawn:void_sword_abilities", {
        onUse: handleUse,
        onHitEntity: handleHit
    });
    ensureLoop();
    console.warn("[Orespawn] Habilidades del Vacio registradas: micro-singularidad pasiva, agujero negro 55 de mana cada 40 s.");
}
