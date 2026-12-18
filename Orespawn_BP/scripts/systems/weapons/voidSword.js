import { system, EntityDamageCause } from "@minecraft/server";
import { getEntityRelation } from "../entityRelations.js";
import { trySpendSwordMana } from "./manaCosts.js";

// Vacio = agujero negro (idea elegida por Cristian
// 2026-12-17, tier 5 legendario, 55 de mana):
// Pasiva Infeccion del Vacio (gratis, pedido por
//   Cristian 2026-12-17): cada golpe INFECTA al enemigo
//   (siempre, sin azar). El primer infectado espera con
//   orbes morados; al infectar a un segundo, los dos se
//   ATRAEN halandose el uno al otro y se APLASTAN
//   mutuamente durante 3 s. Si infectas a un tercero
//   mientras dura el enlace, se suma al grupo y el
//   enlace se renueva a 3 s. Nunca aliados/Ruby/pasivos.
// Activa Circulo del Vacio v2 (55 de mana, enf. 40 s,
// rediseno pedido por Cristian 2026-12-17 porque la v1
// no se veia/no hacia nada): clic derecho crea un
// CIRCULO MORADO BRILLANTE (entidad emisiva girando)
// que VUELA hacia donde apuntas durante 5 s; arrastra
// hacia el a todos los mobs enemigos en 10 bloques y
// los aplasta (dano cada medio segundo, mas cerca =
// mas dano). Al cerrarse implosiona y los lanza.
//   Nunca toca al jugador, aliados, Ruby ni pasivos.
const VOID = {
    infectWaitTicks: 200,  // 10 s esperando al segundo
    linkTicks: 60,         // 3 s de atraccion/aplaste
    linkCrushDamage: 2,    // cada 10 ticks ya pegados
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
// Infeccion por jugador+dimension:
// key -> { owner, dimension, infected: Map(id -> entity),
//          waitUntil, activeUntil }
const infections = new Map();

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
// PASIVA: INFECCION DEL VACIO
// Golpeas a un zombi (infectado, orbes morados),
// golpeas a otro y los dos se halan el uno al otro
// hasta pegarse y aplastarse mutuamente 3 s.
// =============================================
function infectionKey(player, target) {
    let dim = "?";
    try { dim = target.dimension.id; } catch {}
    return player.id + "|" + dim;
}
function aliveInfected(group) {
    const alive = [];
    for (const [id, e] of group.infected) {
        let ok = false;
        try {
            ok = e?.isValid && (e.getComponent("minecraft:health")?.currentValue ?? 1) > 0;
        } catch {}
        if (ok) alive.push(e);
        else group.infected.delete(id);
    }
    return alive;
}
function handleHit(event) {
    const player = event.attackingEntity;
    const target = event.hitEntity;
    if (player?.typeId !== "minecraft:player" || !isEnemy(target)) return;
    if (event.hadEffect === false) return;
    const now = system.currentTick;
    const key = infectionKey(player, target);
    let group = infections.get(key);
    if (!group) {
        group = {
            owner: player,
            dimension: target.dimension,
            infected: new Map(),
            waitUntil: 0,
            activeUntil: 0
        };
        infections.set(key, group);
    }
    group.owner = player;
    group.dimension = target.dimension;
    const wasInfected = group.infected.has(target.id);
    group.infected.set(target.id, target);
    const alive = aliveInfected(group);
    voidParticles(target.dimension, target.location, 14, 1.4);
    try {
        target.dimension.spawnParticle("orespawn:orbe_morado", {
            x: target.location.x, y: target.location.y + 1.4, z: target.location.z
        });
    } catch {}
    if (alive.length >= 2) {
        // Segundo (o nuevo) infectado: enlace de 3 s.
        // Re-golpear a uno ya infectado no renueva, para
        // que el aplaste dure sus 3 s y se suelte.
        if (!wasInfected || group.activeUntil <= now) {
            group.activeUntil = now + VOID.linkTicks;
            console.warn("[Orespawn] Infeccion del Vacio: enlace activado, " +
                alive.length + " infectados se atraen y se aplastan 3 s.");
        }
    } else {
        group.waitUntil = now + VOID.infectWaitTicks;
        console.warn("[Orespawn] Infeccion del Vacio: 1 infectado esperando otro (10 s).");
    }
    ensureLoop();
}
function tickInfections() {
    const now = system.currentTick;
    for (const [key, group] of infections) {
        const alive = aliveInfected(group);
        const active = alive.length >= 2 && now < group.activeUntil;
        if (!active) {
            // Esperando al segundo: orbes morados encima
            // para que se vea quien esta infectado.
            if (alive.length === 1 && now < group.waitUntil) {
                if (now % 5 === 0) {
                    const e = alive[0];
                    try {
                        group.dimension.spawnParticle("orespawn:orbe_morado", {
                            x: e.location.x, y: e.location.y + 1.4, z: e.location.z
                        });
                    } catch {}
                }
                continue;
            }
            // Se acabo el enlace (o murio uno): se sueltan.
            if (group.activeUntil > 0) {
                for (const e of alive) voidParticles(group.dimension, e.location, 10, 1.2);
                console.warn("[Orespawn] Infeccion del Vacio: enlace terminado, se sueltan.");
            }
            infections.delete(key);
            continue;
        }
        // Centro del grupo: cada infectado tira hacia el,
        // o sea el uno hacia el otro.
        const center = { x: 0, y: 0, z: 0 };
        for (const e of alive) {
            center.x += e.location.x;
            center.y += e.location.y;
            center.z += e.location.z;
        }
        center.x /= alive.length;
        center.y /= alive.length;
        center.z /= alive.length;
        // Linea de orbes morados entre infectados y centro.
        if (now % 2 === 0) {
            for (const e of alive) {
                for (let k = 1; k <= 4; k++) {
                    const t = k / 5;
                    try {
                        group.dimension.spawnParticle("orespawn:orbe_morado", {
                            x: e.location.x + (center.x - e.location.x) * t,
                            y: e.location.y + 1.0 + (center.y - e.location.y) * t,
                            z: e.location.z + (center.z - e.location.z) * t
                        });
                    } catch {}
                }
            }
        }
        for (const e of alive) {
            try {
                const dx = center.x - e.location.x;
                const dz = center.z - e.location.z;
                const dist = Math.hypot(dx, dz);
                const v = e.getVelocity();
                if (dist > 0.9) {
                    // Servo de velocidad: halon fuerte y
                    // constante hacia el otro, con un poco
                    // de elevacion para que no se trabe con
                    // el suelo ni con su propia IA.
                    const speed = Math.min(0.38, 0.18 + dist * 0.04);
                    e.applyImpulse({
                        x: ((dx / dist) * speed - v.x) * 0.85,
                        y: (0.14 - v.y) * 0.6,
                        z: ((dz / dist) * speed - v.z) * 0.85
                    });
                } else {
                    // Ya pegados: se sostienen aplastandose,
                    // sin salir disparados ni orbitar.
                    e.applyImpulse({
                        x: -v.x * 0.8 + dx * 0.2,
                        y: -v.y * 0.8,
                        z: -v.z * 0.8 + dz * 0.2
                    });
                    // Aplaste mutuo: dano cada medio segundo
                    // solo cuando ya estan pegados.
                    if (now % 10 === 0) {
                        damageEnemy(e, VOID.linkCrushDamage, group.owner);
                        voidParticles(group.dimension, e.location, 6, 1.0);
                    }
                }
            } catch {}
        }
    }
}

// =============================================
// ACTIVA: AGUJERO NEGRO
// =============================================
function tickHoles() {
    for (let i = holes.length - 1; i >= 0; i--) {
        const h = holes[i];
        h.ticksLeft--;
        // Vuela hacia donde apuntaba, flotando con vaiven.
        h.center.x += h.dir.x * 0.09;
        h.center.z += h.dir.z * 0.09;
        h.center.y = h.baseY + Math.sin(system.currentTick * 0.15) * 0.35;
        if (h.entity?.isValid) {
            try {
                h.entity.teleport(
                    { x: h.center.x, y: h.center.y - 1.5, z: h.center.z },
                    { rotation: { x: 0, y: h.yaw } }
                );
            } catch {}
        }
        // Anillo de orbes morados brillantes girando.
        const angle = system.currentTick * 0.5;
        for (let k = 0; k < 12; k++) {
            const a = angle + k * (Math.PI / 6);
            try {
                h.dimension.spawnParticle("orespawn:orbe_morado", {
                    x: h.center.x + Math.cos(a) * 1.9,
                    y: h.center.y + Math.sin(a) * 1.9,
                    z: h.center.z + Math.sin(a * 0.5) * 0.4
                });
            } catch {}
        }
        try {
            h.dimension.spawnParticle("minecraft:endrod", h.center);
        } catch {}
        // Arrastra a los enemigos en 10 bloques y aplasta.
        for (const e of enemiesNear(h.dimension, h.center, VOID.holeRadius, h.owner?.id)) {
            try {
                const dx = h.center.x - e.location.x;
                const dy = h.center.y - (e.location.y + 0.9);
                const dz = h.center.z - e.location.z;
                const dist = Math.hypot(dx, dy, dz) || 0.01;
                const v = e.getVelocity();
                if (dist <= 1.8) {
                    // Pegado al circulo: lo sostiene aplastandolo.
                    e.applyImpulse({
                        x: -v.x * 0.85 + dx * 0.25,
                        y: -v.y * 0.85 + dy * 0.25 + 0.06,
                        z: -v.z * 0.85 + dz * 0.25
                    });
                } else {
                    // Tirón fuerte hacia el circulo, mas giro.
                    const pull = Math.min(0.75, 0.30 + dist * 0.05);
                    e.applyImpulse({
                        x: (dx / dist) * pull - v.x * 0.25 + (-dz / dist) * 0.12,
                        y: Math.max(-0.2, Math.min(0.45, (dy / dist) * pull + 0.12)),
                        z: (dz / dist) * pull - v.z * 0.25 + (dx / dist) * 0.12
                    });
                }
                if (system.currentTick % 10 === 0) {
                    damageEnemy(e, dist <= 2.5 ? VOID.crushNear : VOID.crushFar, h.owner);
                }
            } catch {}
        }
        if (h.ticksLeft <= 0) {
            voidParticles(h.dimension, h.center, 40, 3.0);
            for (let k = 0; k < 24; k++) {
                try {
                    h.dimension.spawnParticle("orespawn:orbe_morado", {
                        x: h.center.x + (Math.random() - 0.5) * 4,
                        y: h.center.y + (Math.random() - 0.5) * 4,
                        z: h.center.z + (Math.random() - 0.5) * 4
                    });
                } catch {}
            }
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
            if (h.entity?.isValid) {
                try { h.entity.remove(); } catch {}
            }
            holes.splice(i, 1);
        }
    }
}
let loopStarted = false;
function ensureLoop() {
    if (loopStarted) return;
    loopStarted = true;
    system.runInterval(() => { tickHoles(); tickInfections(); }, 1);
}
function handleUse(event) {
    const player = event.source;
    if (player?.typeId !== "minecraft:player") return;
    const now = system.currentTick;
    const readyAt = cooldowns.get(player.id) ?? 0;
    if (now < readyAt) {
        player.sendMessage(`§5Circulo del Vacio estara listo en ${Math.ceil((readyAt - now) / 20)} segundos.`);
        return;
    }
    if (!trySpendSwordMana(player, "orespawn:void_sword", "Circulo del Vacio")) return;
    ensureLoop();
    // Nace 4 bloques frente a ti, flotando a tu altura:
    // imposible no verlo. Vuela en tu direccion.
    const dir = player.getViewDirection();
    const flatLen = Math.hypot(dir.x, dir.z) || 1;
    const flat = { x: dir.x / flatLen, z: dir.z / flatLen };
    const center = {
        x: player.location.x + flat.x * 4,
        y: player.location.y + 2.2,
        z: player.location.z + flat.z * 4
    };
    let entity = undefined;
    try {
        entity = player.dimension.spawnEntity("orespawn:circulo_vacio", {
            x: center.x, y: center.y - 1.5, z: center.z
        });
    } catch (err) {
        console.warn("[Orespawn] Circulo del Vacio: no se pudo crear la entidad: " + err);
    }
    const yaw = Math.atan2(-flat.x, flat.z) * 180 / Math.PI;
    holes.push({
        owner: player,
        dimension: player.dimension,
        center,
        baseY: center.y,
        dir: flat,
        yaw,
        entity,
        ticksLeft: VOID.holeTicks
    });
    cooldowns.set(player.id, now + VOID.cooldown);
    console.warn("[Orespawn] Circulo del Vacio v2 lanzado: circulo morado brillante volando, arrastra y aplasta 5 s en 10 bloques.");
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
    console.warn("[Orespawn] Habilidades del Vacio v3 registradas: pasiva infeccion (dos infectados se atraen y se aplastan 3 s), circulo morado brillante que vuela y aplasta 5 s, 55 de mana cada 40 s.");
}
