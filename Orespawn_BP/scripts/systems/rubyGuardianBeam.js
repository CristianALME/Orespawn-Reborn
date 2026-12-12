import { world, system } from "@minecraft/server";
import { isHostileEntity } from "./entityRelations.js";

// RAYO VISUAL DE LOS GUARDIANES RUBY (v2, 2026-12-12)
// El beam vanilla lo dibuja un pase hardcodeado solo para
// minecraft:guardian / elder_guardian; con identifier propio
// el dano llega pero el rayo no se ve ("telepatia").
// v1 leia guardian.target: esa propiedad existe en la API
// pero esta marcada pre-release y en estable puede venir
// undefined para este ataque, asi que nunca dibujaba.
// v2 obtiene el objetivo de forma fiable:
//  1) guardian.target si viene y es valido;
//  2) si no, el hostil mas cercano a <=16 bloques (mismo
//     criterio que su nearest_attackable_target);
//  3) el evento entityHurt confirma la victima real cuando
//     el guardian hace dano y sincroniza el destello.
// Solo dibuja particulas: no hace dano ni cambia targeting.

const INTERVALO_TICKS = 2;
const DISTANCIA_MAXIMA = 16;
const CARGA_TICKS = 36;
const DISPARO_TICKS = 6;
const CICLO_TICKS = CARGA_TICKS + DISPARO_TICKS;
const SEPARACION_CARGA = 0.5;
const SEPARACION_DISPARO = 0.25;
const MAX_PARTICULAS_POR_GUARDIAN = 72;
const MAX_PARTICULAS_POR_INTERVALO = 360;
const PARTICULA_RAYO = "minecraft:redstone_wire_dust_particle";
const PARTICULA_DISPARO = "minecraft:basic_flame_particle";
const GUARDIANES_RUBY = {
    "orespawn:ruby_guardian": 0.45,
    "orespawn:ruby_guardian_anciano": 1.0
};
const DIMENSIONES = ["overworld", "nether", "the_end"];
const estadoPorGuardian = new Map(); // id -> {ticks, victimaId, victimaHasta}
let inicializado = false;
let avisoPrimerObjetivo = false;
let tickActual = 0;

function distanciaEntre(a, b) {
    const dx=b.x-a.x, dy=b.y-a.y, dz=b.z-a.z;
    return Math.sqrt(dx*dx+dy*dy+dz*dz);
}
function esObjetivoValido(guardian, e) {
    try {
        return !!e && e.isValid && e.id !== guardian.id &&
            e.typeId !== "minecraft:player" &&
            !e.typeId.startsWith("orespawn:ruby_") &&
            isHostileEntity(e);
    } catch { return false; }
}
function objetivoCercano(dimension, guardian) {
    let mejor, mejorDist = Infinity;
    let cercanos = [];
    try {
        cercanos = dimension.getEntities({
            location: guardian.location,
            maxDistance: DISTANCIA_MAXIMA
        });
    } catch { return undefined; }
    for (const e of cercanos) {
        if (!esObjetivoValido(guardian, e)) continue;
        const d = distanciaEntre(guardian.location, e.location);
        if (d < mejorDist) { mejorDist = d; mejor = e; }
    }
    return mejor;
}
function obtenerObjetivo(dimension, guardian, estado) {
    // Victima confirmada por entityHurt reciente: manda ella.
    if (estado?.victimaId && tickActual <= estado.victimaHasta) {
        try {
            const v = world.getEntity(estado.victimaId);
            if (esObjetivoValido(guardian, v) &&
                distanciaEntre(guardian.location, v.location) <= DISTANCIA_MAXIMA)
                return v;
        } catch {}
    }
    try {
        const t = guardian.target;
        if (esObjetivoValido(guardian, t)) return t;
    } catch {}
    return objetivoCercano(dimension, guardian);
}
function centroDelObjetivo(o) {
    try {
        const c = o.getHeadLocation();
        return { x: c.x, y: c.y - 0.3, z: c.z };
    } catch {
        const p = o.location;
        return { x: p.x, y: p.y + 0.9, z: p.z };
    }
}
function dibujarRayo(dimension, desde, hasta, esDisparo, presupuesto) {
    const distancia = distanciaEntre(desde, hasta);
    const separacion = esDisparo ? SEPARACION_DISPARO : SEPARACION_CARGA;
    let puntos = Math.min(Math.floor(distancia / separacion) + 1,
        MAX_PARTICULAS_POR_GUARDIAN, presupuesto);
    if (puntos <= 0) return 0;
    for (let i = 0; i < puntos; i++) {
        const t = puntos === 1 ? 1 : i / (puntos - 1);
        const posicion = {
            x: desde.x + (hasta.x - desde.x) * t,
            y: desde.y + (hasta.y - desde.y) * t,
            z: desde.z + (hasta.z - desde.z) * t
        };
        try {
            dimension.spawnParticle(PARTICULA_RAYO, posicion);
            if (esDisparo) dimension.spawnParticle(PARTICULA_DISPARO, posicion);
        } catch { return i; }
    }
    return puntos * (esDisparo ? 2 : 1);
}
function actualizarRayos() {
    tickActual += INTERVALO_TICKS;
    let presupuesto = MAX_PARTICULAS_POR_INTERVALO;
    const vistos = new Set();
    for (const dimensionId of DIMENSIONES) {
        let dimension;
        try { dimension = world.getDimension(dimensionId); } catch { continue; }
        for (const tipoId of Object.keys(GUARDIANES_RUBY)) {
            let guardianes = [];
            try { guardianes = dimension.getEntities({ type: tipoId }); } catch { continue; }
            for (const guardian of guardianes) {
                try {
                    if (!guardian.isValid) continue;
                    const estado = estadoPorGuardian.get(guardian.id) ??
                        { ticks: 0, victimaId: undefined, victimaHasta: 0 };
                    const objetivo = obtenerObjetivo(dimension, guardian, estado);
                    if (!objetivo) { estadoPorGuardian.delete(guardian.id); continue; }
                    const ojo = { x: guardian.location.x,
                        y: guardian.location.y + GUARDIANES_RUBY[tipoId],
                        z: guardian.location.z };
                    const centro = centroDelObjetivo(objetivo);
                    if (distanciaEntre(ojo, centro) > DISTANCIA_MAXIMA) {
                        estadoPorGuardian.delete(guardian.id); continue;
                    }
                    if (!avisoPrimerObjetivo) {
                        avisoPrimerObjetivo = true;
                        console.warn("[Orespawn] Rayo de guardian Ruby: primer objetivo detectado (" +
                            objetivo.typeId + "), dibujando rayo.");
                    }
                    vistos.add(guardian.id);
                    estado.ticks += INTERVALO_TICKS;
                    if (estado.ticks >= CICLO_TICKS) estado.ticks -= CICLO_TICKS;
                    estadoPorGuardian.set(guardian.id, estado);
                    if (presupuesto <= 0) continue;
                    presupuesto -= dibujarRayo(dimension, ojo, centro,
                        estado.ticks >= CARGA_TICKS, presupuesto);
                } catch { estadoPorGuardian.delete(guardian.id); }
            }
        }
    }
    for (const id of estadoPorGuardian.keys())
        if (!vistos.has(id)) estadoPorGuardian.delete(id);
}
export function initializeRubyGuardianBeam() {
    if (inicializado) return;
    inicializado = true;
    // Victima real y destello sincronizado con el dano.
    try {
        world.afterEvents.entityHurt.subscribe((event) => {
            try {
                const atacante = event.damageSource?.damagingEntity;
                const victima = event.hurtEntity;
                if (!atacante || !(atacante.typeId in GUARDIANES_RUBY)) return;
                if (!esObjetivoValido(atacante, victima)) return;
                const estado = estadoPorGuardian.get(atacante.id) ??
                    { ticks: 0, victimaId: undefined, victimaHasta: 0 };
                estado.victimaId = victima.id;
                estado.victimaHasta = tickActual + CICLO_TICKS;
                estado.ticks = CARGA_TICKS; // destello ya
                estadoPorGuardian.set(atacante.id, estado);
                const ojo = { x: atacante.location.x,
                    y: atacante.location.y + GUARDIANES_RUBY[atacante.typeId],
                    z: atacante.location.z };
                dibujarRayo(atacante.dimension, ojo,
                    centroDelObjetivo(victima), true,
                    MAX_PARTICULAS_POR_GUARDIAN);
            } catch {}
        });
    } catch {}
    system.runInterval(actualizarRayos, INTERVALO_TICKS);
    console.warn("[Orespawn] Rayo visual de guardianes Ruby inicializado.");
}
