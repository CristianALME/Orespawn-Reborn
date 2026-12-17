import { world, system, EquipmentSlot, EntityDamageCause } from "@minecraft/server";
import { getEntityRelation } from "../entityRelations.js";
import { trySpendSwordMana } from "./manaCosts.js";

// Jade = viento (idea elegida por Cristian 2026-12-17):
// Pasiva (gratis, con la espada en la mano):
//   - Doble salto: en el aire, volver a pulsar salto
//     da un segundo impulso hacia arriba (uno por vuelo).
//   - Caida lenta: mientras caes, el viento te frena
//     (sin dano de caida, como el efecto vanilla).
// Activa Tornado (20 de mana tier 2, enfriamiento 20 s):
//   clic derecho crea un tornado de 6 bloques de radio
//   donde estas, dura 4 s: levanta a los enemigos en
//   espiral, los gira y les hace 1 de dano cada medio
//   segundo. Nunca toca aliados, Ruby ni pasivos.
const JADE = {
    doubleJumpVelocity: 0.55, // velocidad vertical del 2o salto
    tornadoRadius: 6,
    tornadoTicks: 80,         // 4 s
    tornadoDamage: 1,         // cada 10 ticks dentro
    cooldown: 400             // 20 s
};
const cooldowns = new Map();
const tornadoes = [];
const jumpState = new Map(); // playerId -> {airJumps, wasJumping, airTicks}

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
function holdingJade(player) {
    try {
        const item = player.getComponent("minecraft:equippable")
            ?.getEquipment(EquipmentSlot.Mainhand);
        return item?.typeId === "orespawn:jade_sword";
    } catch { return false; }
}
function windParticles(dimension, loc, n = 6, spread = 0.6) {
    for (let i = 0; i < n; i++) {
        try {
            dimension.spawnParticle("minecraft:basic_smoke_particle", {
                x: loc.x + (Math.random() - 0.5) * spread,
                y: loc.y + Math.random() * 0.3,
                z: loc.z + (Math.random() - 0.5) * spread
            });
        } catch {}
    }
}

// =============================================
// PASIVA: DOBLE SALTO + CAIDA LENTA
// =============================================
function tickPassive() {
    for (const player of world.getPlayers()) {
        try {
            if (!holdingJade(player)) {
                jumpState.delete(player.id);
                continue;
            }
            let st = jumpState.get(player.id);
            if (!st) {
                st = { airJumps: 0, wasJumping: false, airTicks: 0 };
                jumpState.set(player.id, st);
            }
            const jumping = player.isJumping === true;
            if (player.isOnGround || player.isInWater || player.isClimbing) {
                st.airJumps = 0;
                st.airTicks = 0;
            } else {
                st.airTicks++;
                const vy = player.getVelocity().y;
                // Doble salto: nueva pulsacion en el aire,
                // tras unos ticks de vuelo para no contar el
                // salto normal desde el suelo.
                if (jumping && !st.wasJumping && st.airJumps < 1 && st.airTicks > 4) {
                    st.airJumps++;
                    const impulse = JADE.doubleJumpVelocity - Math.min(vy, JADE.doubleJumpVelocity);
                    player.applyImpulse({ x: 0, y: impulse, z: 0 });
                    windParticles(player.dimension, player.location, 10, 1.0);
                } else if (vy < -0.15) {
                    // Caida lenta solo bajando, para no frenar
                    // el salto ni el doble salto al subir.
                    player.addEffect("slow_falling", 10, {
                        amplifier: 0,
                        showParticles: false
                    });
                }
            }
            st.wasJumping = jumping;
        } catch {
            // Jugador saliendo: se limpia en la siguiente pasada.
        }
    }
}

// =============================================
// ACTIVA: TORNADO
// =============================================
function tickTornadoes() {
    for (let i = tornadoes.length - 1; i >= 0; i--) {
        const t = tornadoes[i];
        t.ticksLeft--;
        const angle = system.currentTick * 0.45;
        // Espiral visible: anillos girando a varias alturas.
        for (let ring = 0; ring < 4; ring++) {
            const y = t.center.y + 0.3 + ring * 0.9;
            const radius = 1.2 + ring * 1.1;
            for (let k = 0; k < 6; k++) {
                const a = angle + k * (Math.PI / 3) + ring * 0.7;
                try {
                    t.dimension.spawnParticle("minecraft:basic_smoke_particle", {
                        x: t.center.x + Math.cos(a) * radius,
                        y,
                        z: t.center.z + Math.sin(a) * radius
                    });
                } catch {}
            }
        }
        // Levantar y girar enemigos dentro del radio.
        let enemies = [];
        try {
            enemies = t.dimension.getEntities().filter(e =>
                e.id !== t.owner?.id && isEnemy(e) &&
                Math.hypot(e.location.x - t.center.x, e.location.z - t.center.z) <= JADE.tornadoRadius &&
                Math.abs(e.location.y - t.center.y) <= 6);
        } catch {}
        for (const e of enemies) {
            try {
                const dx = e.location.x - t.center.x;
                const dz = e.location.z - t.center.z;
                const len = Math.hypot(dx, dz) || 1;
                const vy = e.getVelocity().y;
                e.applyImpulse({
                    // Tangencial (gira) + un poco hacia el centro.
                    x: (-dz / len) * 0.22 - (dx / len) * 0.06,
                    y: Math.max(0, 0.32 - vy) * 0.55,
                    z: (dx / len) * 0.22 - (dz / len) * 0.06
                });
                if (system.currentTick % 10 === 0) {
                    let applied = false;
                    try {
                        applied = e.applyDamage(JADE.tornadoDamage, {
                            cause: EntityDamageCause.magic,
                            damagingEntity: t.owner?.isValid ? t.owner : undefined
                        });
                    } catch {}
                    if (!applied) {
                        try { e.applyDamage(JADE.tornadoDamage); } catch {}
                    }
                }
            } catch {}
        }
        if (t.ticksLeft <= 0) tornadoes.splice(i, 1);
    }
}
let loopStarted = false;
function ensureLoop() {
    if (loopStarted) return;
    loopStarted = true;
    system.runInterval(() => {
        tickPassive();
        tickTornadoes();
    }, 1);
}
function handleUse(event) {
    const player = event.source;
    if (player?.typeId !== "minecraft:player") return;
    const now = system.currentTick;
    const readyAt = cooldowns.get(player.id) ?? 0;
    if (now < readyAt) {
        player.sendMessage(`§aTornado estará listo en ${Math.ceil((readyAt - now) / 20)} segundos.`);
        return;
    }
    if (!trySpendSwordMana(player, "orespawn:jade_sword", "Tornado")) return;
    ensureLoop();
    tornadoes.push({
        owner: player,
        dimension: player.dimension,
        center: { ...player.location },
        ticksLeft: JADE.tornadoTicks
    });
    cooldowns.set(player.id, now + JADE.cooldown);
}
export function registerJadeSwordAbilities(registry) {
    registry.registerCustomComponent("orespawn:jade_sword_abilities", {
        onUse: handleUse
    });
    ensureLoop();
    console.warn("[Orespawn] Habilidades de Jade registradas: viento, doble salto y caida lenta en mano, tornado 20 de mana cada 20 s.");
}
