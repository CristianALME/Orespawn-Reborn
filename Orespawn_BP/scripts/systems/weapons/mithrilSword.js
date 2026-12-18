import { system, EntityDamageCause } from "@minecraft/server";
import { getEntityRelation } from "../entityRelations.js";
import { trySpendSwordMana } from "./manaCosts.js";

// Mithril = explosiones (spec de Cristian 2026-12-18,
// ultima espada, tier 2, 20 de mana):
// Pasiva (gratis): cada golpe tiene 25% de probabilidad
//   de explotar en el enemigo golpeado. La explosion
//   solo dana enemigos cercanos: no destruye bloques,
//   no dana al jugador, aliados, Ruby ni pasivos.
// Activa (20 de mana, enfriamiento 25 s): explota todo
//   alrededor del jugador como si explotaran 3 TNT,
//   pero sin destruir bloques y sin danar al jugador:
//   solo mobs enemigos.
//
// Nota tecnica: NO se usa dimension.createExplosion
// porque la explosion real dana a TODO lo que este
// cerca (jugador, pasivos, aliados). En su lugar la
// explosion se simula: particulas de fuego/humo +
// sonido random.explode + dano y empuje aplicados por
// codigo solo a enemigos, con dano que baja segun la
// distancia al centro (como una explosion de verdad).
const MITH = {
    passiveChance: 0.25,      // 25% por golpe
    passiveRadius: 3,         // explosion pequena en el golpeado
    passiveDamage: 12,        // en el centro, baja con distancia
    activeRadius: 7,          // como 3 TNT alrededor tuyo
    activeDamage: 30,         // en el centro, baja con distancia
    cooldown: 500             // 25 s
};
const cooldowns = new Map();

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

// Explosion simulada centrada en `center`: visual +
// sonido + dano/empuje solo a enemigos en el radio.
function explode(player, center, radius, maxDamage) {
    const dimension = player.dimension;
    // Visual: nube de fuego y humo del tamano del radio.
    const bursts = Math.floor(radius * 10);
    for (let i = 0; i < bursts; i++) {
        const a = Math.random() * Math.PI * 2;
        const d = Math.random() * radius * 0.8;
        const loc = {
            x: center.x + Math.cos(a) * d,
            y: center.y + Math.random() * 1.6,
            z: center.z + Math.sin(a) * d
        };
        try { dimension.spawnParticle("minecraft:basic_flame_particle", loc); } catch {}
        try { dimension.spawnParticle("minecraft:basic_smoke_particle", loc); } catch {}
    }
    try { dimension.playSound("random.explode", center); } catch {}

    let enemies = [];
    try {
        enemies = dimension.getEntities().filter(e =>
            e.id !== player.id && isEnemy(e) &&
            Math.hypot(e.location.x - center.x, e.location.z - center.z) <= radius &&
            Math.abs(e.location.y - center.y) <= 4);
    } catch {}
    for (const e of enemies) {
        try {
            const dx = e.location.x - center.x;
            const dz = e.location.z - center.z;
            const dist = Math.hypot(dx, dz);
            const len = dist || 1;
            // Dano con caida por distancia: centro = maximo,
            // borde = ~30% del maximo.
            const falloff = 1 - 0.7 * (dist / radius);
            const damage = Math.max(1, Math.round(maxDamage * falloff));
            const push = 0.6 + 1.4 * falloff;
            e.applyImpulse({
                x: (dx / len) * push,
                y: 0.55 * falloff + 0.2,
                z: (dz / len) * push
            });
            let applied = false;
            try {
                applied = e.applyDamage(damage, {
                    cause: EntityDamageCause.entityExplosion,
                    damagingEntity: player
                });
            } catch {}
            if (!applied) {
                try { e.applyDamage(damage); } catch {}
            }
        } catch {}
    }
    return enemies.length;
}

// Pasiva: 25% de explosion al golpear un enemigo.
function handleHit(event) {
    const player = event.attackingEntity;
    const target = event.hitEntity;
    if (player?.typeId !== "minecraft:player" || !isEnemy(target)) return;
    if (event.hadEffect === false) return;
    if (Math.random() >= MITH.passiveChance) return;
    const center = {
        x: target.location.x,
        y: target.location.y + 0.5,
        z: target.location.z
    };
    const hit = explode(player, center, MITH.passiveRadius, MITH.passiveDamage);
    console.warn(`[Orespawn] Explosion pasiva de Mithril (25%): enemigos ${hit}.`);
}

// Activa: explosion tipo 3 TNT alrededor del jugador.
function handleUse(event) {
    const player = event.source;
    if (player?.typeId !== "minecraft:player") return;
    const now = system.currentTick;
    const readyAt = cooldowns.get(player.id) ?? 0;
    if (now < readyAt) {
        player.sendMessage(`§fExplosion de Mithril estara lista en ${Math.ceil((readyAt - now) / 20)} segundos.`);
        return;
    }
    if (!trySpendSwordMana(player, "orespawn:mithril_sword", "Explosion de Mithril")) return;
    const center = {
        x: player.location.x,
        y: player.location.y + 0.5,
        z: player.location.z
    };
    const hit = explode(player, center, MITH.activeRadius, MITH.activeDamage);
    cooldowns.set(player.id, now + MITH.cooldown);
    console.warn(
        `[Orespawn] Explosion activa de Mithril (3 TNT): radio ${MITH.activeRadius}, ` +
        `dano max ${MITH.activeDamage}, enemigos ${hit}.`
    );
}
export function registerMithrilSwordAbilities(registry) {
    registry.registerCustomComponent("orespawn:mithril_sword_abilities", {
        onUse: handleUse,
        onHitEntity: handleHit
    });
    console.warn("[Orespawn] Habilidades de Mithril registradas: pasiva 25% explosion al golpear (solo enemigos, sin destruir), activa explosion como 3 TNT alrededor (20 de mana, 25 s, sin danarte ni destruir).");
}
