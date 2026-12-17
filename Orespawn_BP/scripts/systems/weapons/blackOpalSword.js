import { world, system, EquipmentSlot, EntityDamageCause } from "@minecraft/server";
import {
    hasEnoughSwordMana,
    initializeSwordManaTooltips,
    spendSwordMana
} from "./manaCosts.js";
import { getAttribute } from "../attributes.js";
import { getEntityRelation } from "../entityRelations.js";
import { applyToxina } from "../toxina.js";

// =============================================
// ORESPAWN REBORN - ESPADA DE OPALO NEGRO
// ACTIVA: 3 GUERREROS (la pasiva de hipnosis
// sigue viviendo en darkCorruption.js, intacta)
// =============================================
// - Coste 40 de mana (gratis en Creativo),
//   duracion 30 s, cooldown 45 s.
// - Cada guerrero sortea CON REPETICION entre
//   TODAS las armas del inventario, incluida
//   la propia Opalo Negro y la que llevas en
//   la mano. Si solo llevas la Opalo, las 3
//   salen con ella. Con 2 armas, una se repite.
// - Los guerreros usan la PASIVA del arma que
//   les toco, nunca su activa. La hipnosis de
//   la Opalo no se dispara en cadena porque
//   los guerreros solo atacan hostiles y la
//   hipnosis solo afecta a pasivos.
// - 50% del BONUS del Libro del Aventurero
//   (no la mitad del nivel): mitad del % de
//   Fuerza, mitad de la reduccion de Defensa,
//   10 HP base + mitad de los corazones extra
//   de Vitalidad, mitad del bonus de Agilidad.

const CONFIG = {
    warriors: [
        { id: "orespawn:guerrero_templario", name: "§5Guerrero Templario" },
        { id: "orespawn:guerrero_reverente", name: "§5Guerrero Reverente" },
        { id: "orespawn:guerrero_manto_celestial", name: "§5Guerrero del Manto Celestial" }
    ],
    count: 3,
    manaCost: 40,
    durationTicks: 600, // 30 segundos
    cooldownTicks: 900, // 45 segundos
    updateInterval: 10,
    teleportDistance: 28,
    bowRange: 18,
    bowIntervalTicks: 40
};

// Dano base por arma (el de su item). Lo que no
// este en la tabla usa el valor por defecto.
const WEAPON_DAMAGE = {
    "orespawn:training_sword": 3,
    "orespawn:fluorite_sword": 6,
    "orespawn:rose_quartz_sword": 6,
    "orespawn:malachite_sword": 7,
    "orespawn:jade_sword": 7,
    "orespawn:sapphire_sword": 8,
    "orespawn:ruby_sword": 9,
    "orespawn:aquamarine_sword": 9,
    "orespawn:black_opal_sword": 10,
    "orespawn:alexandrite_sword": 10,
    "orespawn:mithril_sword": 11,
    "orespawn:adamantium_sword": 12,
    "orespawn:vibranium_sword": 14,
    "orespawn:void_sword": 16,
    "orespawn:chaos_sword": 18,
    "minecraft:wooden_sword": 4,
    "minecraft:golden_sword": 4,
    "minecraft:stone_sword": 5,
    "minecraft:iron_sword": 6,
    "minecraft:diamond_sword": 7,
    "minecraft:netherite_sword": 8,
    "minecraft:wooden_axe": 7,
    "minecraft:golden_axe": 7,
    "minecraft:stone_axe": 9,
    "minecraft:iron_axe": 9,
    "minecraft:diamond_axe": 9,
    "minecraft:netherite_axe": 10,
    "minecraft:trident": 9,
    "minecraft:mace": 6,
    "minecraft:bow": 6,
    "minecraft:crossbow": 7
};

const RANGED = new Set(["minecraft:bow", "minecraft:crossbow"]);

const cooldowns = new Map(); // playerId -> tick listo
const shadows = new Map(); // shadowId -> datos
const shadowArrows = new Map(); // arrowId -> shadowId
const applyingPassive = new Set(); // anti-recursion
let controllerId;

function isWeapon(typeId) {
    return /(^|_)(sword|axe|bow|crossbow|trident|mace)$/.test(typeId);
}

function isEnemy(entity) {
    if (!entity?.isValid) return false;
    const relation = getEntityRelation(entity);
    return relation === "hostile" || relation === "boss";
}

function spawnShadowParticles(entity, amount = 6) {
    if (!entity?.isValid) return;
    const o = entity.location;
    for (let i = 0; i < amount; i++) {
        const pos = {
            x: o.x + (Math.random() - 0.5) * 0.8,
            y: o.y + Math.random() * 2.0,
            z: o.z + (Math.random() - 0.5) * 0.8
        };
        try {
            entity.dimension.spawnParticle(
                i % 2 ? "minecraft:witchspell_emitter" : "minecraft:basic_smoke_particle",
                pos
            );
        } catch {}
    }
}

// Todas las armas del inventario (incluida la de
// la mano y la segunda mano). Una entrada por
// hueco ocupado: el sorteo es con repeticion.
function collectWeapons(player) {
    const weapons = [];
    try {
        const container = player.getComponent("minecraft:inventory")?.container;
        if (container) {
            for (let i = 0; i < container.size; i++) {
                const item = container.getItem(i);
                if (item && isWeapon(item.typeId)) weapons.push(item);
            }
        }
    } catch {}
    try {
        const offhand = player.getComponent("minecraft:equippable")
            ?.getEquipment(EquipmentSlot.Offhand);
        if (offhand && isWeapon(offhand.typeId)) weapons.push(offhand);
    } catch {}
    return weapons;
}

function shadowStats(player) {
    const strength = getAttribute(player, "strength");
    const defense = getAttribute(player, "defense");
    const vitality = getAttribute(player, "vitality");
    const agility = getAttribute(player, "agility");
    // Corazones extra reales del jugador (attributeEffects):
    // Vitalidad 5-9 = +4 HP, 10-14 = +8 HP, etc.
    const extraHp = vitality >= 5 ? 4 * Math.floor(vitality / 5) : 0;
    return {
        damageMult: 1 + (strength - 1) * 0.01, // mitad del bonus
        defenseReduction: Math.min(0.375, (defense - 1) * 0.01),
        maxHp: Math.min(40, 10 + extraHp / 2),
        // Mitad del bonus de Agilidad, aproximado a
        // escalones vanilla de Speed (+20% por nivel).
        speedAmplifier: agility >= 10
            ? Math.floor((Math.floor(agility / 5) - 1) / 2)
            : -1
    };
}

function removeShadow(id, withParticles = true) {
    const data = shadows.get(id);
    if (!data) return;
    shadows.delete(id);
    try {
        if (data.entity?.isValid) {
            if (withParticles) spawnShadowParticles(data.entity, 18);
            data.entity.remove();
        }
    } catch {}
}

// Arma VISIBLE en la mano del guerrero.
//
// OJO, causa del "equipada visible: false" x15 en v9:
// el componente de Script API "minecraft:equippable"
// (EntityEquippableComponent) SOLO existe en jugadores,
// segun la documentacion oficial de Microsoft. En un mob
// getComponent devuelve undefined, asi que setEquipment
// nunca equipo nada y la comprobacion con getEquipment
// daba false SIEMPRE, equipara o no equipara replaceitem.
// El log no probaba nada sobre el arma real.
//
// La via que si funciona en mobs es el comando
// replaceitem sobre slot.weapon.mainhand, siempre que la
// entidad lleve minecraft:equip_item (lo llevan zombi,
// esqueleto y los clones Ruby que si muestran su arma;
// a los guerreros les faltaba y se anadio en v10) y el
// hueso rightItem en la geometria (anadido en v9).
//
// La verificacion honesta es hasitem sobre ese slot,
// que si lee el equipo de un mob. Se equipa al spawnear
// y se reintenta a los 2 ticks por si el procesado de la
// tabla de equipo (vacia) al spawnear pisa la mano.
function equipWarriorWeapon(shadow, weaponId) {
    const tag = `orespawn_guerrero_${shadow.id.replace(/[^a-zA-Z0-9_]/g, "")}`;
    const dimension = shadow.dimension;
    const tryEquip = () => {
        if (!shadow.isValid) return false;
        try {
            if (!shadow.hasTag(tag)) shadow.addTag(tag);
            dimension.runCommand(
                `replaceitem entity @e[tag=${tag}] slot.weapon.mainhand 0 ${weaponId}`
            );
            const check = dimension.runCommand(
                `testfor @e[tag=${tag},hasitem={item=${weaponId},location=slot.weapon.mainhand}]`
            );
            return check.successCount > 0;
        } catch (error) {
            console.warn(`[Orespawn Opalo] No se pudo equipar ${weaponId}: ${error}`);
            return false;
        }
    };
    if (tryEquip()) {
        try { shadow.removeTag(tag); } catch {}
        console.warn(`[Orespawn Opalo] Guerrero con arma ${weaponId}, equipada visible: true`);
        return;
    }
    system.runTimeout(() => {
        const equipped = tryEquip();
        try { if (shadow.isValid) shadow.removeTag(tag); } catch {}
        console.warn(`[Orespawn Opalo] Guerrero con arma ${weaponId}, equipada visible: ${equipped} (reintento)`);
    }, 2);
}

function summonShadows(player) {
    const weapons = collectWeapons(player);
    const stats = shadowStats(player);
    let summoned = 0;

    for (let i = 0; i < CONFIG.count; i++) {
        // Sorteo con repeticion entre todas las armas.
        const weapon = weapons.length
            ? weapons[Math.floor(Math.random() * weapons.length)]
            : undefined;
        const angle = (Math.PI * 2 * i) / CONFIG.count + Math.random() * 0.6;
        const pos = {
            x: player.location.x + Math.cos(angle) * 1.8,
            y: player.location.y,
            z: player.location.z + Math.sin(angle) * 1.8
        };
        let shadow;
        try {
            shadow = player.dimension.spawnEntity(CONFIG.warriors[i].id, pos);
        } catch (error) {
            console.warn(`[Orespawn Opalo] Error invocando guerrero: ${error}`);
            continue;
        }
        if (!shadow?.isValid) continue;

        try { shadow.nameTag = CONFIG.warriors[i].name; } catch {}
        try {
            shadow.getComponent("minecraft:health")?.setCurrentValue(stats.maxHp);
        } catch {}
        if (weapon) equipWarriorWeapon(shadow, weapon.typeId);
        // Dueno para follow_owner; si la API no lo
        // permite, el teletransporte de abajo cubre.
        try {
            shadow.getComponent("minecraft:tameable")?.tame(player);
        } catch {}

        shadows.set(shadow.id, {
            entity: shadow,
            owner: player,
            ownerId: player.id,
            weaponId: weapon?.typeId,
            weaponDamage: weapon
                ? (WEAPON_DAMAGE[weapon.typeId] ?? 6)
                : 2, // punos
            stats,
            endTick: system.currentTick + CONFIG.durationTicks,
            topazHits: 0,
            nextShotTick: 0
        });
        spawnShadowParticles(shadow, 16);
        summoned++;
    }
    return summoned;
}

function handleUse(event) {
    const player = event.source;
    if (!player || player.typeId !== "minecraft:player") return;

    const now = system.currentTick;
    const readyAt = cooldowns.get(player.id) ?? 0;
    if (now < readyAt) {
        player.sendMessage(
            `§5Los guerreros estaran listos en ${Math.ceil((readyAt - now) / 20)} segundos.`
        );
        return;
    }
    if (!hasEnoughSwordMana(
        player,
        "orespawn:black_opal_sword",
        "Los guerreros"
    )) return;

    const summoned = summonShadows(player);
    if (summoned === 0) {
        // No salio ningun guerrero: no se cobra mana.
        player.sendMessage("§cNo se pudieron invocar los guerreros.");
        return;
    }

    spendSwordMana(player, "orespawn:black_opal_sword");
    cooldowns.set(player.id, now + CONFIG.cooldownTicks);
    startController();
    player.sendMessage("§5¡Guerreros invocados!");
}

// =============================================
// PASIVAS DEL ARMA DEL GUERRERO (nunca activas)
// Mismos numeros que las espadas del jugador.
// =============================================
function applyWeaponPassive(data, target) {
    const shadow = data.entity;
    switch (data.weaponId) {
        case "orespawn:ruby_sword": { // Hemorragia 20%
            if (Math.random() >= 0.20) return;
            let hits = 4;
            const id = system.runInterval(() => {
                if (!target?.isValid || hits-- <= 0) {
                    system.clearRun(id);
                    return;
                }
                try { target.applyDamage(1); } catch { system.clearRun(id); }
            }, 20);
            break;
        }
        case "orespawn:sapphire_sword": // Congelacion
            try {
                target.addEffect("minecraft:freezing", 40);
                target.addEffect("minecraft:slowness", 40, {
                    amplifier: 1, showParticles: false
                });
            } catch {}
            break;
        case "orespawn:topaz_sword": { // Sobrecarga: cada 3 golpes
            if (++data.topazHits < 3) return;
            data.topazHits = 0;
            const affected = new Set();
            let current = target;
            for (let jump = 0; jump <= 3 && current?.isValid; jump++) {
                affected.add(current.id);
                applyingPassive.add(current.id);
                try {
                    current.applyDamage(5, {
                        cause: EntityDamageCause.magic,
                        damagingEntity: shadow
                    });
                } catch {}
                applyingPassive.delete(current.id);
                const next = current.dimension.getEntities({
                    location: current.location, maxDistance: 5
                }).find(e => isEnemy(e) && !affected.has(e.id));
                if (!next) break;
                current = next;
            }
            break;
        }
        case "orespawn:fluorite_sword": // Toxina 50%
            if (Math.random() >= 0.50) return;
            applyToxina(target, {
                attacker: shadow,
                damage: 1,
                interval: 20,
                duration: 100,
                particles: ["minecraft:mobspell_emitter", "minecraft:basic_smoke_particle"],
                initialParticles: 12,
                tickParticles: 4
            });
            break;
        case "orespawn:malachite_sword": // Aturdimiento 25%
            if (Math.random() >= 0.25) return;
            try {
                target.addEffect("slowness", 40, { amplifier: 255, showParticles: false });
                target.addEffect("weakness", 40, { amplifier: 255, showParticles: false });
            } catch {}
            break;
        case "orespawn:chaos_sword": // Incineracion 75%
            if (Math.random() >= 0.75) return;
            try { target.setOnFire(5, true); } catch {}
            break;
        default:
            // Opalo Negro y demas armas: sin pasiva
            // contra hostiles (la hipnosis es solo
            // para pasivos y el guerrero no los ataca).
            break;
    }
}

function onShadowHit(event) {
    const attacker = event.damageSource?.damagingEntity;
    const target = event.hurtEntity;
    if (!attacker || !target?.isValid) return;
    const data = shadows.get(attacker.id);
    if (!data) return;
    if (applyingPassive.has(target.id)) return;
    if (!isEnemy(target)) return;
    applyWeaponPassive(data, target);
}

// =============================================
// ARCO/BALLESTA: disparo por script
// =============================================
function shadowShoot(data, target) {
    const shadow = data.entity;
    try {
        const from = {
            x: shadow.location.x,
            y: shadow.location.y + 2.4,
            z: shadow.location.z
        };
        const arrow = shadow.dimension.spawnEntity("minecraft:arrow", from);
        if (!arrow?.isValid) return;
        const dx = target.location.x - from.x;
        const dy = target.location.y + 1.0 - from.y;
        const dz = target.location.z - from.z;
        const dist = Math.max(1, Math.sqrt(dx * dx + dz * dz));
        arrow.applyImpulse({
            x: (dx / dist) * 1.6,
            y: dy / dist * 1.6 + dist * 0.03,
            z: (dz / dist) * 1.6
        });
        shadowArrows.set(arrow.id, shadow.id);
        system.runTimeout(() => shadowArrows.delete(arrow.id), 100);
    } catch {}
}

function onArrowHit(event) {
    try {
        const shadowId = shadowArrows.get(event.projectile?.id);
        if (!shadowId) return;
        shadowArrows.delete(event.projectile.id);
        const data = shadows.get(shadowId);
        const target = event.getEntityHit()?.entity;
        if (!data || !isEnemy(target)) return;
        // Dano del arco (la flecha vanilla ya pega
        // algo; esto lo lleva al dano del arma).
        applyingPassive.add(target.id);
        try {
            target.applyDamage(
                Math.max(1, data.weaponDamage * data.stats.damageMult - 2),
                { cause: EntityDamageCause.projectile, damagingEntity: data.entity }
            );
        } catch {}
        applyingPassive.delete(target.id);
    } catch {}
}

// =============================================
// CONTROLADOR: duracion, seguir, particulas
// =============================================
function startController() {
    if (controllerId !== undefined) return;
    controllerId = system.runInterval(() => {
        const now = system.currentTick;
        for (const [id, data] of [...shadows]) {
            const { entity: shadow, owner } = data;
            if (!shadow?.isValid) { shadows.delete(id); continue; }
            let ownerAlive = false;
            try {
                ownerAlive = owner?.isValid &&
                    (owner.getComponent("minecraft:health")?.currentValue ?? 0) > 0;
            } catch {}
            if (!ownerAlive || now >= data.endTick) {
                removeShadow(id);
                continue;
            }
            spawnShadowParticles(shadow, 2);
            if (data.stats.speedAmplifier >= 0) {
                try {
                    shadow.addEffect("speed", 30, {
                        amplifier: data.stats.speedAmplifier,
                        showParticles: false
                    });
                } catch {}
            }
            // Seguir al dueno: teletransporte si se aleja.
            try {
                const dx = owner.location.x - shadow.location.x;
                const dz = owner.location.z - shadow.location.z;
                if (owner.dimension.id !== shadow.dimension.id ||
                    dx * dx + dz * dz > CONFIG.teleportDistance ** 2) {
                    shadow.teleport({
                        x: owner.location.x + 1.5,
                        y: owner.location.y,
                        z: owner.location.z + 1.5
                    }, { dimension: owner.dimension });
                }
            } catch {}
            // Arco: disparar al hostil cercano.
            if (RANGED.has(data.weaponId) && now >= data.nextShotTick) {
                const target = shadow.dimension.getEntities({
                    location: shadow.location, maxDistance: CONFIG.bowRange
                }).find(e => isEnemy(e));
                if (target) {
                    data.nextShotTick = now + CONFIG.bowIntervalTicks;
                    shadowShoot(data, target);
                }
            }
        }
        if (shadows.size === 0) {
            system.clearRun(controllerId);
            controllerId = undefined;
        }
    }, CONFIG.updateInterval);
}

let initialized = false;

export function registerBlackOpalSwordAbilities(registry) {
    registry.registerCustomComponent("orespawn:black_opal_sword_abilities", {
        onUse: handleUse
    });

    // Tooltip de coste de mana de todas las espadas.
    initializeSwordManaTooltips();

    if (!initialized) {
        initialized = true;

        // Dano del guerrero = dano de su arma x mitad
        // del bonus de Fuerza. Nunca contra jugador,
        // Ruby, aliados ni pasivos.
        world.beforeEvents.entityHurt.subscribe((event) => {
            const attacker = event.damageSource?.damagingEntity;
            const target = event.hurtEntity;
            const data = attacker ? shadows.get(attacker.id) : undefined;
            if (data) {
                event.damage = isEnemy(target)
                    ? data.weaponDamage * data.stats.damageMult
                    : 0;
                return;
            }
            // Defensa: mitad de la reduccion del dueno.
            const targetData = target ? shadows.get(target.id) : undefined;
            if (targetData) {
                event.damage *= 1 - targetData.stats.defenseReduction;
            }
        });

        world.afterEvents.entityHurt.subscribe(onShadowHit);
        world.afterEvents.projectileHitEntity.subscribe(onArrowHit);
    }

    console.warn("[Orespawn] Habilidades del Ópalo Negro registradas: activa de 3 guerreros v10 + coste de mana por tier v1.");
}
