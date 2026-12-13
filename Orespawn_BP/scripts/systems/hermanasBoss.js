// Hermanas Akira y Nidalee: jefe dos en uno (fase 1).
// Invocacion siempre juntas y enlazadas, habilidades, enfurecimiento y gatos.
import { world, system, Player } from "@minecraft/server";

const AKIRA = "orespawn:akira";
const NIDALEE = "orespawn:nidalee";
const GATO = "orespawn:gato_enfurecido";
const HERMANAS = new Set([AKIRA, NIDALEE]);
const PROP_PAREJA = "orespawn:hermanas_pareja";
const PROP_ENFURECIDA = "orespawn:hermanas_enfurecida";
const PROP_GATO_PAREJA = "orespawn:gato_pareja";
const PROP_GATO_NACE = "orespawn:gato_nace";

let inicializado = false;
let contadorParejas = 0;
const enfriamientoRugido = new Map(); // entity.id -> tick
const hemorragias = new Map(); // player.id -> pulsos restantes
const direccionCirculo = new Map(); // nidalee.id -> 1 | -1
const enfriamientoSalto = new Map(); // entity.id -> tick
const enSalto = new Set(); // entity.id saltando o agazapada para saltar
const bucleVisto = new Set(); // diagnostico: log una vez por jefa en el bucle
const enfriamientoMaullido = new Map(); // entity.id -> tick (ambiente, sin spam)
const enfriamientoSonido = new Map(); // "entity.id:tipo" -> tick (herida/zarpazo/paso)
const enfriamientoGato = new Map(); // gato.id -> tick

// Salto epico por script (sustituye leap_at_target vanilla, invisible en
// jefas grandes: ventana corta de distancia e yd 0.65/0.35 para ~3 bloques).
// Nidalee asesina: alto, largo y frecuente. Akira tanque: corto, pesado, raro.
// Herencia al enfurecer (diseno del usuario 2026-12-13):
// - Muere Nidalee: Akira hereda tambien su salto de asesina (ver intentarSalto).
// - Muere Akira: Nidalee se regenera al instante el 75% de su NUEVA vida
//   maxima enfurecida (1000 HP, iguala la vida base de Akira), gana su rugido
//   sonic boom, knockback resistance 1.0 y Resistencia I permanente.
const NIDALEE_ENFURECIDA_VIDA_MAX = 1000;
const NIDALEE_REGENERACION = 0.75; // 75% de la vida maxima enfurecida = 750 HP

const SALTO = {
    [NIDALEE]: { min: 5, max: 16, enfriamiento: 90, enfriamientoEnfurecida: 70,
        vertical: 0.95, horizontalMin: 0.55, horizontalMax: 0.95, factorDistancia: 0.075, techo: 5 },
    [AKIRA]: { min: 6, max: 13, enfriamiento: 180, enfriamientoEnfurecida: 140,
        vertical: 0.72, horizontalMin: 0.45, horizontalMax: 0.70, factorDistancia: 0.055, techo: 4 }
};

function hermanaDe(typeId) { return typeId === AKIRA ? NIDALEE : AKIRA; }
function nombreDe(typeId) { return typeId === AKIRA ? "Akira" : "Nidalee"; }
// OJO: en @minecraft/server 2.x isValid es una PROPIEDAD booleana, no un
// metodo. Llamarla e.isValid() lanzaba TypeError, el catch devolvia false
// siempre y todo el sistema quedaba muerto en silencio (sin hermana, sin
// salto, sin enfurecimiento) aunque el log de inicializacion salia bien.
function valida(e) { try { return !!e && e.isValid === true; } catch { return false; } }
function diag(mensaje) { console.warn(`[Orespawn][Hermanas] ${mensaje}`); }
function distancia(a, b) {
    const dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z;
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
}
function buscarPareja(entidad) {
  try {
    const parejaId = entidad.getDynamicProperty(PROP_PAREJA);
    if (!parejaId) return undefined;
    const candidatas = entidad.dimension.getEntities({ type: hermanaDe(entidad.typeId) });
    return candidatas.find(e => valida(e) && e.getDynamicProperty(PROP_PAREJA) === parejaId);
  } catch (error) {
    diag(`ERROR en buscarPareja: ${error}`);
    return undefined;
  }
}
function enlazar(a, b) {
    let parejaId = a.getDynamicProperty(PROP_PAREJA) || b.getDynamicProperty(PROP_PAREJA);
    if (!parejaId) parejaId = `pareja-${Date.now()}-${++contadorParejas}`;
    a.setDynamicProperty(PROP_PAREJA, parejaId);
    b.setDynamicProperty(PROP_PAREJA, parejaId);
    return parejaId;
}

// 1. Siempre juntas: al aparecer una sin pareja, llega la otra a su lado.
function alAparecer(entidad) {
  try {
    if (!HERMANAS.has(entidad.typeId)) return;
    diag(`detectada ${entidad.typeId} valida=${valida(entidad)} pareja=${entidad.getDynamicProperty(PROP_PAREJA) ?? "sin enlazar"}`);
    if (!valida(entidad)) return;
    // Primer salto a los 2 segundos de aparecer, no encima del jugador al invocar.
    if (!enfriamientoSalto.has(entidad.id)) {
        enfriamientoSalto.set(entidad.id, system.currentTick + 40);
    }
    if (entidad.getDynamicProperty(PROP_ENFURECIDA)) { diag("superviviente enfurecida: no se re-invoca a la muerta"); return; }
    if (buscarPareja(entidad)) { diag("ya tiene pareja enlazada viva"); return; } // ya enlazada (incluye recarga de mundo)
    // ¿Hay una hermana sin enlazar cerca? Enlazar con ella, no duplicar.
    const cercanas = entidad.dimension.getEntities({
        type: hermanaDe(entidad.typeId), location: entidad.location, maxDistance: 64
    }).filter(e => valida(e) && !e.getDynamicProperty(PROP_PAREJA)
        && !e.getDynamicProperty(PROP_ENFURECIDA));
    if (cercanas.length > 0) { enlazar(entidad, cercanas[0]); diag("enlazada con hermana cercana sin enlazar"); return; }
    if (entidad.getDynamicProperty(PROP_PAREJA)) { diag("tiene ID de pareja pero la hermana no esta viva cerca: no se invoca otra"); return; }
    diag(`invocando a su hermana ${hermanaDe(entidad.typeId)} al lado...`);
    const pos = entidad.location;
    const hermana = entidad.dimension.spawnEntity(hermanaDe(entidad.typeId),
        { x: pos.x + 3, y: pos.y, z: pos.z });
    if (valida(hermana)) {
        enlazar(entidad, hermana);
        world.sendMessage(`§c¡Las hermanas ${nombreDe(entidad.typeId)} y ${nombreDe(hermana.typeId)} han aparecido juntas!`);
        diag("hermana invocada y enlazada OK");
    } else {
        diag("ERROR: spawnEntity no devolvio una hermana valida");
    }
  } catch (error) {
    diag(`ERROR en alAparecer: ${error}`);
  }
}

// Sonidos propios (RP sounds/orespawn/hermanas/*.ogg, sintetizados desde
// cero: maullido distorsionado grave, rugido, zarpazo...). Nidalee aguda
// asesina, Akira grave tanque. Volumen >1 = se escucha de lejos, de jefe.
function sonidoJefa(jefa, tipo, volumen = 2, pitch = 1) {
    const quien = jefa.typeId === AKIRA ? "akira" : "nidalee";
    try { jefa.dimension.playSound(`mob.orespawn.${quien}.${tipo}`, jefa.location, { volume: volumen, pitch }); } catch {}
}
function sonidoConEnfriamiento(entidad, clave, ticks, fn) {
    const k = `${entidad.id}:${clave}`;
    if ((enfriamientoSonido.get(k) ?? 0) > system.currentTick) return;
    enfriamientoSonido.set(k, system.currentTick + ticks);
    fn();
}

function ponerPropiedad(entidad, nombre, valor) {
    try { entidad.setProperty(nombre, valor); } catch { /* propiedad no lista aun */ }
}

// 4 y 5. Enfurecimiento + gatos al morir la hermana.
function enfurecer(superviviente, muertaNombre) {
    if (!valida(superviviente) || superviviente.getDynamicProperty(PROP_ENFURECIDA)) return;
    // Vida antes de enfurecer: la regeneracion de Nidalee se suma sobre ella,
    // asi el grupo de componentes no la deja llena por su cuenta ni se duplica.
    let vidaAntes;
    try { vidaAntes = superviviente.getComponent("minecraft:health")?.currentValue; } catch {}
    superviviente.setDynamicProperty(PROP_ENFURECIDA, true);
    superviviente.triggerEvent("orespawn:enrage"); // crece, hereda stats fuertes
    if (superviviente.typeId === NIDALEE) {
        // Herencia de Akira: regenera el 75% de su nueva vida maxima (750 de
        // 1000 HP) al instante, con tope en la vida maxima, y Resistencia I.
        system.runTimeout(() => {
            if (!valida(superviviente)) return;
            try {
                const salud = superviviente.getComponent("minecraft:health");
                const vidaMax = salud?.effectiveMax ?? NIDALEE_ENFURECIDA_VIDA_MAX;
                const base = vidaAntes ?? salud?.currentValue ?? 0;
                salud?.setCurrentValue(Math.min(vidaMax, base + vidaMax * NIDALEE_REGENERACION));
            } catch {}
            try { superviviente.addEffect("resistance", 40, { amplifier: 0, showParticles: false }); } catch {}
            const p = superviviente.location;
            for (let i = 0; i < 20; i++) {
                try { superviviente.dimension.spawnParticle("minecraft:heart_particle",
                    { x: p.x + (Math.random() - 0.5) * 3, y: p.y + 1 + Math.random() * 2.5, z: p.z + (Math.random() - 0.5) * 3 }); } catch {}
            }
            try { superviviente.dimension.playSound("random.levelup", p, { volume: 1.5, pitch: 1.2 }); } catch {}
            world.sendMessage("§d¡Nidalee hereda la resistencia de Akira y regenera el 75% de su vida!");
        }, 1);
    }
    ponerPropiedad(superviviente, "orespawn:enraged", true); // piel ojos rojos
    ponerPropiedad(superviviente, "orespawn:roaring", true);
    system.runTimeout(() => { if (valida(superviviente)) ponerPropiedad(superviviente, "orespawn:roaring", false); }, 30);
    const parejaId = superviviente.getDynamicProperty(PROP_PAREJA);
    world.sendMessage(`§4¡${muertaNombre} ha caido! ¡${nombreDe(superviviente.typeId)} se ha enfurecido y llama a su manada!`);
    sonidoJefa(superviviente, "enrage", 3); // rugido + maullido distorsionado propios
    for (let i = 0; i < 24; i++) {
        const p = superviviente.location;
        try { superviviente.dimension.spawnParticle("minecraft:redstone_dust_particle",
            { x: p.x + (Math.random() - 0.5) * 4, y: p.y + Math.random() * 3, z: p.z + (Math.random() - 0.5) * 4 }); } catch {}
    }
    // Unos 10 gatos agresivos alrededor.
    for (let i = 0; i < 10; i++) {
        const ang = (i / 10) * Math.PI * 2;
        const p = superviviente.location;
        try {
            const gato = superviviente.dimension.spawnEntity(GATO,
                { x: p.x + Math.cos(ang) * 4, y: p.y + 1, z: p.z + Math.sin(ang) * 4 });
            if (valida(gato)) {
                gato.setDynamicProperty(PROP_GATO_PAREJA, parejaId);
                gato.setDynamicProperty(PROP_GATO_NACE, system.currentTick);
            }
        } catch {}
    }
}

// 3a. Rugido de Akira (o Nidalee enfurecida): disparo tipo sonic boom.
function intentarRugido(jefa, jugador) {
    const ahora = system.currentTick;
    if ((enfriamientoRugido.get(jefa.id) ?? 0) > ahora) return;
    const d = distancia(jefa.location, jugador.location);
    if (d < 5 || d > 24) return;
    enfriamientoRugido.set(jefa.id, ahora + 160); // 8 segundos
    ponerPropiedad(jefa, "orespawn:roaring", true);
    try { jefa.dimension.playSound("mob.warden.sonic_charge", jefa.location, { volume: 2 }); } catch {}
    system.runTimeout(() => {
        if (!valida(jefa)) return;
        ponerPropiedad(jefa, "orespawn:roaring", false);
        if (!valida(jugador)) return;
        const a = { x: jefa.location.x, y: jefa.location.y + 2, z: jefa.location.z };
        const b = { x: jugador.location.x, y: jugador.location.y + 1, z: jugador.location.z };
        const pasos = Math.max(4, Math.floor(distancia(a, b) * 2));
        for (let i = 0; i <= pasos; i++) {
            const t = i / pasos;
            try { jefa.dimension.spawnParticle("minecraft:sonic_explosion",
                { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t }); } catch {}
        }
        try { jefa.dimension.playSound("mob.warden.sonic_boom", jefa.location, { volume: 2 }); } catch {}
        sonidoJefa(jefa, "roar", 3); // su rugido encima del sonic boom
        if (distancia(jefa.location, jugador.location) <= 26) {
            jugador.applyDamage(12);
            const dx = jugador.location.x - jefa.location.x;
            const dz = jugador.location.z - jefa.location.z;
            const len = Math.sqrt(dx * dx + dz * dz) || 1;
            try { jugador.applyKnockback({ x: (dx / len) * 2.2, z: (dz / len) * 2.2 }, 0.6); } catch {}
        }
    }, 20); // 1 segundo de carga
}

// Salto de embestida: se agazapa (animacion pounce), se lanza con impulso
// hacia el jugador anticipando su movimiento y aterriza con polvo y empuje
// leve si cae encima. Sin dano extra: el zarpazo melee de siempre hace el resto.
function vigilarAterrizaje(jefa, jugador, ticksEnAire) {
    if (!valida(jefa)) { enSalto.delete(jefa?.id); return; }
    if (ticksEnAire >= 8 && jefa.isOnGround) {
        enSalto.delete(jefa.id);
        ponerPropiedad(jefa, "orespawn:pouncing", false);
        const p = jefa.location;
        for (let i = 0; i < 16; i++) {
            const ang = (i / 16) * Math.PI * 2;
            try { jefa.dimension.spawnParticle("minecraft:basic_smoke_particle",
                { x: p.x + Math.cos(ang) * 1.6, y: p.y + 0.2, z: p.z + Math.sin(ang) * 1.6 }); } catch {}
        }
        sonidoJefa(jefa, "land", 2);
        if (valida(jugador) && distancia(p, jugador.location) <= 3.5) {
            const dx = jugador.location.x - p.x, dz = jugador.location.z - p.z;
            const len = Math.sqrt(dx * dx + dz * dz) || 1;
            try { jugador.applyKnockback({ x: (dx / len) * 0.9, z: (dz / len) * 0.9 }, 0.25); } catch {}
        }
        return;
    }
    if (ticksEnAire > 60) { // red de seguridad: nunca quedarse en estado salto
        enSalto.delete(jefa.id);
        ponerPropiedad(jefa, "orespawn:pouncing", false);
        return;
    }
    system.runTimeout(() => vigilarAterrizaje(jefa, jugador, ticksEnAire + 2), 2);
}

function intentarSalto(jefa, jugador) {
    // Akira enfurecida hereda el salto de Nidalee: alto, largo y frecuente
    // (rango 5-16, vertical 0.95, enfriamiento 70 ticks), no su salto tanque.
    const enfurecida = !!jefa.getDynamicProperty(PROP_ENFURECIDA);
    const cfg = (jefa.typeId === AKIRA && enfurecida) ? SALTO[NIDALEE] : SALTO[jefa.typeId];
    if (!cfg || enSalto.has(jefa.id)) return false;
    if ((enfriamientoSalto.get(jefa.id) ?? 0) > system.currentTick) return false;
    if (!jefa.isOnGround || jefa.isInWater) return false;
    try { if (jefa.getProperty("orespawn:roaring")) return false; } catch {}
    const a = jefa.location, b = jugador.location;
    const dx = b.x - a.x, dz = b.z - a.z, dy = b.y - a.y;
    const horizontal = Math.sqrt(dx * dx + dz * dz);
    if (horizontal < cfg.min || horizontal > cfg.max || Math.abs(dy) > 6) return false;
    // No atravesar paredes: si un bloque corta la linea hasta el jugador, no salta.
    try {
        const origen = { x: a.x, y: a.y + 2, z: a.z };
        const dir = { x: dx / horizontal, y: (dy - 1) / horizontal, z: dz / horizontal };
        const golpe = jefa.dimension.getBlockFromRay(origen, dir, { maxDistance: horizontal });
        if (golpe && golpe.distance < horizontal - 2) return false;
        // Techo bajo: no estrellarse contra el techo.
        const techo = jefa.dimension.getBlock(
            { x: Math.floor(a.x), y: Math.floor(a.y) + cfg.techo, z: Math.floor(a.z) });
        if (techo && techo.typeId !== "minecraft:air") return false;
    } catch {}
    enfriamientoSalto.set(jefa.id, system.currentTick
        + (enfurecida ? cfg.enfriamientoEnfurecida : cfg.enfriamiento));
    enSalto.add(jefa.id);
    // Agazapado telegrafiado 6 ticks con la animacion pounce, frenando en seco.
    ponerPropiedad(jefa, "orespawn:pouncing", true);
    try {
        const v = jefa.getVelocity();
        jefa.applyImpulse({ x: -v.x * 0.8, y: 0, z: -v.z * 0.8 });
    } catch {}
    system.runTimeout(() => {
        if (!valida(jefa) || !valida(jugador)) {
            enSalto.delete(jefa.id);
            if (valida(jefa)) ponerPropiedad(jefa, "orespawn:pouncing", false);
            return;
        }
        // Apuntar a donde estara el jugador, no a donde estaba.
        let pv = { x: 0, z: 0 };
        try { pv = jugador.getVelocity(); } catch {}
        const tx = jugador.location.x + pv.x * 10 - jefa.location.x;
        const tz = jugador.location.z + pv.z * 10 - jefa.location.z;
        const dist = Math.sqrt(tx * tx + tz * tz) || 1;
        const impulsoH = Math.min(cfg.horizontalMax,
            Math.max(cfg.horizontalMin, dist * cfg.factorDistancia));
        const impulsoY = cfg.vertical
            + Math.max(-0.15, Math.min(0.25, (jugador.location.y - jefa.location.y) * 0.03));
        try { jefa.dimension.playSound("mob.orespawn.hermanas.pounce", jefa.location, { volume: 1.8 }); } catch {}
        try { jefa.applyImpulse({ x: (tx / dist) * impulsoH, y: impulsoY, z: (tz / dist) * impulsoH }); diag(`${nombreDe(jefa.typeId)} salta hacia el jugador (distancia ${dist.toFixed(1)})`); } catch (error) { diag(`ERROR aplicando impulso de salto: ${error}`); }
        vigilarAterrizaje(jefa, jugador, 0);
    }, 6);
    return true;
}

export function initializeHermanasBoss() {
    if (inicializado) return;
    inicializado = true;

    world.afterEvents.entitySpawn.subscribe(ev => {
        // Pequena espera: la entidad termina de cargar y su pareja puede registrarse.
        system.runTimeout(() => alAparecer(ev.entity), 5);
    });

    world.afterEvents.entityDie.subscribe(ev => {
      try {
        const muerta = ev.deadEntity;
        if (!HERMANAS.has(muerta.typeId)) return;
        diag(`muerte detectada de ${muerta.typeId}, buscando a su hermana...`);
        enSalto.delete(muerta.id);
        const pareja = buscarPareja(muerta);
        diag(pareja ? `hermana encontrada (${pareja.typeId}): enfureciendo` : "ERROR: hermana enlazada no encontrada, no hay enfurecimiento");
        try { sonidoJefa(muerta, "death", 3); } catch {}
        if (pareja) enfurecer(pareja, nombreDe(muerta.typeId));
      } catch (error) {
        diag(`ERROR en entityDie: ${error}`);
      }
    });

    world.afterEvents.entityHurt.subscribe(ev => {
        const victima = ev.hurtEntity;
        const atacante = ev.damageSource?.damagingEntity;
        // Animacion de herida de las hermanas.
        if (HERMANAS.has(victima.typeId) && valida(victima)) {
            sonidoConEnfriamiento(victima, "hurt", 20, () => sonidoJefa(victima, "hurt", 2));
            ponerPropiedad(victima, "orespawn:hurt_anim", true);
            system.runTimeout(() => { if (valida(victima)) ponerPropiedad(victima, "orespawn:hurt_anim", false); }, 8);
        }
        // 3b. Hemorragia de Nidalee (o Akira enfurecida): 50% al golpear al jugador.
        // Version jefe: 1 de dano por pulso, 4 pulsos cada 20 ticks, particulas rojas.
        // No toca la Ruby Sword ni su Hemorragia original.
        // instanceof Player (no typeId) para que tsc sepa que victima es
        // Player y tiene sendMessage; Entity a secas no lo tiene.
        // Zarpazo al golpear al jugador (hermanas y gatos), sin spam.
        if (victima instanceof Player && valida(atacante)
            && (HERMANAS.has(atacante.typeId) || atacante.typeId === GATO)) {
            sonidoConEnfriamiento(atacante, "swipe", 12, () => {
                try { atacante.dimension.playSound("mob.orespawn.hermanas.swipe", atacante.location, { volume: 1.8 }); } catch {}
            });
        }
        if (victima instanceof Player && valida(atacante)) {
            const esNidalee = atacante.typeId === NIDALEE;
            const esAkiraEnfurecida = atacante.typeId === AKIRA
                && atacante.getDynamicProperty(PROP_ENFURECIDA);
            if ((esNidalee || esAkiraEnfurecida) && Math.random() < 0.5
                && !hemorragias.has(victima.id)) {
                hemorragias.set(victima.id, 4);
                victima.sendMessage("§c¡Hemorragia! Las garras de la hermana te han herido.");
            }
        }
    });

    // Bucle cada 10 ticks: rugido, acecho en circulo, hemorragia y gatos.
    system.runInterval(() => {
        for (const dimension of [world.getDimension("overworld"), world.getDimension("nether"), world.getDimension("the_end")]) {
            let jefas = [];
            try { jefas = [...dimension.getEntities({ type: AKIRA }), ...dimension.getEntities({ type: NIDALEE })]; } catch { continue; }
            for (const jefa of jefas.filter(valida)) {
                if (!bucleVisto.has(jefa.id)) { bucleVisto.add(jefa.id); diag(`bucle principal viendo a ${jefa.typeId} en ${dimension.id}`); }
                // Resistencia I permanente de Nidalee enfurecida (herencia Akira).
                if (jefa.typeId === NIDALEE && jefa.getDynamicProperty(PROP_ENFURECIDA)) {
                    try { jefa.addEffect("resistance", 40, { amplifier: 0, showParticles: false }); } catch {}
                }
                const jugador = dimension.getPlayers()
                    .filter(p => valida(p))
                    .sort((x, y) => distancia(jefa.location, x.location) - distancia(jefa.location, y.location))[0];
                if (!jugador || distancia(jefa.location, jugador.location) > 48) continue;
                // Maullido distorsionado de ambiente/acecho: ocasional, con
                // enfriamiento largo y aleatorio para que de miedo, no spam.
                // Nidalee maulla mas seguido; enfurecida, mas grave y seguido.
                if ((enfriamientoMaullido.get(jefa.id) ?? 0) <= system.currentTick
                    && !enSalto.has(jefa.id)) {
                    const enfurecida = !!jefa.getDynamicProperty(PROP_ENFURECIDA);
                    sonidoJefa(jefa, "meow", 2.2, enfurecida ? 0.8 : 1);
                    const base = jefa.typeId === NIDALEE ? 240 : 360;
                    enfriamientoMaullido.set(jefa.id, system.currentTick
                        + (enfurecida ? base / 2 : base) + Math.floor(Math.random() * 240));
                }
                // Pasos pesados al moverse en suelo cerca del jugador.
                try {
                    const v = jefa.getVelocity();
                    const velH = Math.sqrt(v.x * v.x + v.z * v.z);
                    if (jefa.isOnGround && velH > 0.12 && distancia(jefa.location, jugador.location) < 24) {
                        sonidoConEnfriamiento(jefa, "step", jefa.typeId === AKIRA ? 14 : 10,
                            () => sonidoJefa(jefa, "step", jefa.typeId === AKIRA ? 1.6 : 1.2));
                    }
                } catch {}
                // Salto primero: si se lanza, este ciclo no ruge ni acecha.
                const salto = intentarSalto(jefa, jugador);
                const puedeRugir = jefa.typeId === AKIRA
                    || (jefa.typeId === NIDALEE && jefa.getDynamicProperty(PROP_ENFURECIDA));
                if (!salto && !enSalto.has(jefa.id) && puedeRugir) intentarRugido(jefa, jugador);
                // Nidalee acecha en circulo: empuje lateral suave a media distancia.
                // Solo en suelo y sin saltar: en el aire mandaba el impulso del salto.
                if (!salto && jefa.typeId === NIDALEE && jefa.isOnGround && !enSalto.has(jefa.id)) {
                    const d = distancia(jefa.location, jugador.location);
                    if (d > 6 && d < 14 && Math.random() < 0.3) {
                        const dir = direccionCirculo.get(jefa.id) ?? 1;
                        if (Math.random() < 0.2) direccionCirculo.set(jefa.id, -dir);
                        const dx = jugador.location.x - jefa.location.x;
                        const dz = jugador.location.z - jefa.location.z;
                        const len = Math.sqrt(dx * dx + dz * dz) || 1;
                        try { jefa.applyImpulse({ x: (-dz / len) * 0.25 * dir, y: 0, z: (dx / len) * 0.25 * dir }); } catch {}
                    }
                }
            }
            // Gatos: desaparecen si muere la jefa o a los 120 segundos.
            let gatos = [];
            try { gatos = dimension.getEntities({ type: GATO }); } catch {}
            for (const gato of gatos.filter(valida)) {
                if ((enfriamientoGato.get(gato.id) ?? 0) <= system.currentTick && Math.random() < 0.25) {
                    enfriamientoGato.set(gato.id, system.currentTick + 160 + Math.floor(Math.random() * 240));
                    try { gato.dimension.playSound("mob.orespawn.gato.meow", gato.location, { volume: 1.4 }); } catch {}
                }
                const parejaId = gato.getDynamicProperty(PROP_GATO_PAREJA);
                const nace = gato.getDynamicProperty(PROP_GATO_NACE) ?? 0;
                const jefaViva = [...dimension.getEntities({ type: AKIRA }), ...dimension.getEntities({ type: NIDALEE })]
                    .some(j => valida(j) && j.getDynamicProperty(PROP_PAREJA) === parejaId);
                if (!jefaViva || system.currentTick - nace > 2400) {
                    try { gato.remove(); } catch {}
                }
            }
        }
        // Pulsos de hemorragia cada 20 ticks (este bucle corre cada 10).
        if (system.currentTick % 20 === 0) {
            for (const [playerId, pulsos] of [...hemorragias]) {
                const jugador = world.getAllPlayers().find(p => p.id === playerId && valida(p));
                if (!jugador || pulsos <= 0) { hemorragias.delete(playerId); continue; }
                jugador.applyDamage(1);
                try { jugador.dimension.spawnParticle("minecraft:redstone_dust_particle",
                    { x: jugador.location.x, y: jugador.location.y + 1, z: jugador.location.z }); } catch {}
                hemorragias.set(playerId, pulsos - 1);
            }
        }
    }, 10);

    console.warn("[Orespawn] Hermanas Akira y Nidalee inicializadas: siempre aparecen juntas.");
}
