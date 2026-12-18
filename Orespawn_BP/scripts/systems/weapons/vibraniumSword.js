import { world, system, EquipmentSlot, EntityDamageCause } from "@minecraft/server";
import { getEntityRelation } from "../entityRelations.js";
import { trySpendSwordMana } from "./manaCosts.js";

// Vibranium = energia cinetica (idea elegida por Cristian
// 2026-12-17, tier 5 legendaria, 55 de mana):
// Pasiva Absorcion Cinetica (gratis, espada en mano):
//   - La mitad del dano cinetico que recibes (golpes,
//     proyectiles, explosiones y CAIDAS) no te baja vida
//     y se guarda como carga SIN LIMITE (pedido de
//     Cristian 2026-12-18). Velocidad de carga ORIGINAL
//     de la v1: carga ganada = lo absorbido, sin x3.
//   - Orbes morados girando a tu alrededor: mas carga,
//     mas orbes. Saltas de alto y aterrizas cargado.
// Activa Descarga (55 de mana, enfriamiento 30 s):
//   clic derecho suelta TODA la carga en una onda de
//   choque: radio 5-12 bloques (tope solo visual/de
//   rendimiento) y dano 8 + 0.8 por carga, SIN tope:
//   mas carga acumulada = mas dano, siempre. Sin carga,
//   onda pequena igual. Nunca toca aliados,
//   Ruby ni pasivos.
const VIB = {
    absorbFraction: 0.5,   // mitad del dano no baja vida
    chargeMultiplier: 1,   // v1 original: carga = absorbido
    // SIN maxCharge: la carga no tiene limite.
    baseRadius: 5,         // + carga/8, tope 12 (rendimiento)
    maxRadius: 12,
    baseDamage: 8,         // + 0.8 por carga, sin tope
    damagePerCharge: 0.8,
    cooldown: 600          // 30 s
};
// Causas cineticas que el vibranium puede absorber.
// Fuego, veneno, ahogo, vacio etc. NO: eso no es
// energia cinetica.
const KINETIC_CAUSES = new Set([
    EntityDamageCause.entityAttack,
    EntityDamageCause.projectile,
    EntityDamageCause.fall,
    EntityDamageCause.entityExplosion,
    EntityDamageCause.blockExplosion
]);
const charges = new Map();   // playerId -> carga, sin limite
const cooldowns = new Map();
const shockwaves = [];       // ondas expandiendose (visual)
const milestoneNotified = new Map(); // ultimo aviso cada 40 de carga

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
function holdingVibranium(player) {
    try {
        const item = player.getComponent("minecraft:equippable")
            ?.getEquipment(EquipmentSlot.Mainhand);
        return item?.typeId === "orespawn:vibranium_sword";
    } catch { return false; }
}
function orb(dimension, loc) {
    try { dimension.spawnParticle("orespawn:orbe_morado", loc); } catch {}
}

// =============================================
// PASIVA: ABSORCION CINETICA
// Antes de que el dano se aplique: la mitad se
// descuenta de la vida y se suma a la carga.
// =============================================
function onBeforeHurt(event) {
    try {
        const player = event.hurtEntity;
        if (player?.typeId !== "minecraft:player") return;
        if (!KINETIC_CAUSES.has(event.damageSource?.cause)) return;
        if (!holdingVibranium(player)) return;
        if (event.damage <= 0) return;

        const absorbed = event.damage * VIB.absorbFraction;
        event.damage -= absorbed;

        const before = charges.get(player.id) ?? 0;
        const after = before + absorbed * VIB.chargeMultiplier;
        charges.set(player.id, after);

        // Aviso cada 40 de carga (ya no hay maximo).
        const milestone = Math.floor(after / 40);
        if (milestone > (milestoneNotified.get(player.id) ?? 0)) {
            milestoneNotified.set(player.id, milestone);
            player.sendMessage(`§d¡Carga cinética: ${Math.floor(after)}! La Descarga haría ${Math.floor(VIB.baseDamage + after * VIB.damagePerCharge)} de daño.`);
        }
        // Destello de orbes al absorber el golpe.
        for (let i = 0; i < 5; i++) {
            const a = Math.random() * Math.PI * 2;
            orb(player.dimension, {
                x: player.location.x + Math.cos(a) * 0.7,
                y: player.location.y + 0.4 + Math.random() * 1.2,
                z: player.location.z + Math.sin(a) * 0.7
            });
        }
    } catch {}
}

// Orbes girando: se ve la carga sin abrir nada.
function tickOrbs() {
    if (system.currentTick % 3 !== 0) return;
    for (const player of world.getPlayers()) {
        try {
            const charge = charges.get(player.id) ?? 0;
            if (charge <= 0 || !holdingVibranium(player)) continue;
            const count = Math.min(12, 2 + Math.floor(charge / 8)); // 2..12 orbes (visual)
            const angle = system.currentTick * 0.18;
            for (let i = 0; i < count; i++) {
                const a = angle + (i * Math.PI * 2) / count;
                orb(player.dimension, {
                    x: player.location.x + Math.cos(a) * 0.9,
                    y: player.location.y + 1.0 + Math.sin(angle * 2 + i) * 0.25,
                    z: player.location.z + Math.sin(a) * 0.9
                });
            }
        } catch {}
    }
}

// =============================================
// ACTIVA: DESCARGA (onda de choque segun carga)
// =============================================
function tickShockwaves() {
    for (let i = shockwaves.length - 1; i >= 0; i--) {
        const w = shockwaves[i];
        w.ticksLeft--;
        // Anillo expandiendose hasta el radio final.
        const progress = 1 - w.ticksLeft / w.totalTicks;
        const radius = Math.max(0.5, w.radius * progress);
        const points = 16 + Math.floor(radius * 4);
        for (let k = 0; k < points; k++) {
            const a = (k * Math.PI * 2) / points;
            orb(w.dimension, {
                x: w.center.x + Math.cos(a) * radius,
                y: w.center.y + 0.4,
                z: w.center.z + Math.sin(a) * radius
            });
            orb(w.dimension, {
                x: w.center.x + Math.cos(a) * radius,
                y: w.center.y + 1.2,
                z: w.center.z + Math.sin(a) * radius
            });
        }
        if (w.ticksLeft <= 0) shockwaves.splice(i, 1);
    }
}
let loopStarted = false;
function ensureLoop() {
    if (loopStarted) return;
    loopStarted = true;
    world.beforeEvents.entityHurt.subscribe(onBeforeHurt);
    system.runInterval(() => {
        tickOrbs();
        tickShockwaves();
    }, 1);
}
function handleUse(event) {
    const player = event.source;
    if (player?.typeId !== "minecraft:player") return;
    const now = system.currentTick;
    const readyAt = cooldowns.get(player.id) ?? 0;
    if (now < readyAt) {
        player.sendMessage(`§dDescarga estará lista en ${Math.ceil((readyAt - now) / 20)} segundos.`);
        return;
    }
    if (!trySpendSwordMana(player, "orespawn:vibranium_sword", "Descarga")) return;
    ensureLoop();

    const charge = charges.get(player.id) ?? 0;
    const radius = Math.min(VIB.maxRadius, VIB.baseRadius + charge / 8); // 5..12
    const damage = VIB.baseDamage + charge * VIB.damagePerCharge;        // 8+, sin tope
    const center = { ...player.location };

    let enemies = [];
    try {
        enemies = player.dimension.getEntities().filter(e =>
            e.id !== player.id && isEnemy(e) &&
            Math.hypot(e.location.x - center.x, e.location.z - center.z) <= radius &&
            Math.abs(e.location.y - center.y) <= 4);
    } catch {}
    for (const e of enemies) {
        try {
            const dx = e.location.x - center.x;
            const dz = e.location.z - center.z;
            const len = Math.hypot(dx, dz) || 1;
            const push = Math.min(2.6, 0.8 + charge * 0.04); // empuje con tope fisico
            e.applyImpulse({
                x: (dx / len) * push,
                y: 0.7,
                z: (dz / len) * push
            });
            let applied = false;
            try {
                applied = e.applyDamage(damage, {
                    cause: EntityDamageCause.magic,
                    damagingEntity: player
                });
            } catch {}
            if (!applied) {
                try { e.applyDamage(damage); } catch {}
            }
        } catch {}
    }

    shockwaves.push({
        dimension: player.dimension,
        center,
        radius,
        ticksLeft: 12,
        totalTicks: 12
    });
    charges.set(player.id, 0);
    milestoneNotified.delete(player.id);
    cooldowns.set(player.id, now + VIB.cooldown);
    console.warn(
        `[Orespawn] Descarga de Vibranium: carga ${Math.floor(charge)}, ` +
        `radio ${radius.toFixed(1)}, dano ${Math.floor(damage)}, ` +
        `enemigos ${enemies.length}.`
    );
}
export function registerVibraniumSwordAbilities(registry) {
    registry.registerCustomComponent("orespawn:vibranium_sword_abilities", {
        onUse: handleUse
    });
    ensureLoop();
    console.warn("[Orespawn] Habilidades de Vibranium v3 registradas: absorbe mitad del dano cinetico, carga velocidad original v1 SIN LIMITE (caidas incluidas), Descarga 55 de mana cada 30 s, dano 8 + 0.8 por carga sin tope.");
}
