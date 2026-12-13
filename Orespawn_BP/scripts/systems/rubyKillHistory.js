
import { world } from "@minecraft/server";

import {
    getEntityRelation,
    isAlliedEntity
} from "./entityRelations.js";
import { initializeRubyGuardianBeam } from "./rubyGuardianBeam.js";
import { initializeHermanasBoss } from "./hermanasBoss.js";

// ======================================
// CONFIGURACION DEL HISTORIAL DE RUBY
// ======================================

const HISTORY_PROPERTY = "orespawn:ruby_kill_history";
const MAX_HISTORY = 3;

// Excepciones neutrales que si entran en el historial porque
// su variante Ruby ya funciona en juego (revision 2026-12-12):
// la Abeja y el Enderman son neutrales en entityRelations.js,
// asi que sin esta excepcion su baja nunca se registraria.
// El Esqueleto y el Warden no necesitan excepcion: ya son
// hostiles en entityRelations.js.
//
// Antes aqui estaban minecraft:iron_golem y minecraft:wither.
// Se quitaron porque no tenian variante Ruby y resucitarlos
// como vanilla era un error. El iron_golem vuelve el
// 2026-12-12: ahora si tiene variante Ruby propia
// (orespawn:ruby_golem_hierro). El wither sigue fuera.
const SPECIAL_ALLOWED = new Set([
    "minecraft:bee",
    "minecraft:enderman",
    // Neutrales vanilla con variante Ruby nueva: su baja
    // tambien entra en el historial (2026-12-12).
    "minecraft:piglin",
    // Golem de Hierro: neutral vanilla, entra solo porque
    // ya tiene variante Ruby (2026-12-12).
    "minecraft:iron_golem"
]);

// Familias que identifican enemigos.
// Los futuros enemigos de Orespawn deben incluir
// la familia "orespawn_hostile".
// Los jefes deben incluir "orespawn_boss".


// ======================================
// LECTURA DEL HISTORIAL
// ======================================

export function getRubyKillHistory(player) {
    try {
        const saved = player.getDynamicProperty(HISTORY_PROPERTY);

        if (typeof saved !== "string") {
            return [];
        }

        const history = JSON.parse(saved);

        return Array.isArray(history)
            ? history.slice(0, MAX_HISTORY)
            : [];

    } catch (error) {
        console.warn(
            `[Orespawn] Error leyendo historial Ruby: ${error}`
        );

        return [];
    }
}

// ======================================
// GUARDAR EL HISTORIAL
// ======================================


function saveRubyKillHistory(player, history) {
    try {
        if (history.length === 0) {
            player.setDynamicProperty(HISTORY_PROPERTY, undefined);
            return true;
        }

        player.setDynamicProperty(
            HISTORY_PROPERTY,
            JSON.stringify(history.slice(0, MAX_HISTORY))
        );

        return true;

    } catch (error) {
        console.warn(
            `[Orespawn] Error guardando historial Ruby: ${error}`
        );

        return false;
    }
}

// ======================================
// BORRAR HISTORIAL
// ======================================

export function clearRubyKillHistory(player) {
    try {
        player.setDynamicProperty(HISTORY_PROPERTY, undefined);
        return true;
    } catch (error) {
        console.warn(
            `[Orespawn] Error borrando historial Ruby: ${error}`
        );
        return false;
    }
}

// ======================================
// ACTUALIZAR HISTORIAL RESTANTE
// ======================================

export function updateRubyKillHistory(player, remainingEnemies) {
    return saveRubyKillHistory(player, remainingEnemies);
}


// ======================================
// CLASIFICACION DE ENEMIGOS
// ======================================

function isAllowedResurrection(entity) {
    try {
        const typeId = entity.typeId;

        // Ninguna criatura Ruby puede entrar en el historial.
        if (isAlliedEntity(entity)) {
            return false;
        }

        // Excepciones especiales permitidas.
        if (SPECIAL_ALLOWED.has(typeId)) {
            return true;
        }

        // Solo se registran entidades clasificadas como hostiles.
        return getEntityRelation(entity) === "hostile";

    } catch (error) {
        console.warn(
            `[Orespawn] Error clasificando enemigo: ${error}`
        );

        return false;
    }
}


// ======================================
// CAPTURAR VARIANTES
// ======================================

function getNumericComponentValue(entity, componentId) {
    try {
        const component = entity.getComponent(componentId);

        if (component && typeof component.value === "number") {
            return component.value;
        }
    } catch {
        // Algunas entidades no tienen este componente.
    }

    return undefined;
}

function createEnemySnapshot(entity) {
    return {
        typeId: entity.typeId,
        nameTag: entity.nameTag || "",
        variant: getNumericComponentValue(
            entity,
            "minecraft:variant"
        ),
        markVariant: getNumericComponentValue(
            entity,
            "minecraft:mark_variant"
        ),
        skinId: getNumericComponentValue(
            entity,
            "minecraft:skin_id"
        )
    };
}

// ======================================
// REGISTRAR MUERTES
// ======================================

function registerEnemyDeath(event) {
    try {
        const deadEntity = event.deadEntity;
        const attacker = event.damageSource?.damagingEntity;

        if (!attacker || attacker.typeId !== "minecraft:player") {
            return;
        }

        if (!deadEntity || !isAllowedResurrection(deadEntity)) {
            return;
        }

        const player = attacker;
        const snapshot = createEnemySnapshot(deadEntity);

        const history = getRubyKillHistory(player);

        // El enemigo más reciente queda primero.
        history.unshift(snapshot);

        // Solo conservamos los tres últimos.
        const updatedHistory = history.slice(0, MAX_HISTORY);

        saveRubyKillHistory(player, updatedHistory);

        console.warn(
            `[Orespawn] Ruby registró una baja de ${snapshot.typeId}.`
        );

    } catch (error) {
        console.warn(
            `[Orespawn] Error registrando muerte: ${error}`
        );
    }
}

// ======================================
// INICIALIZACION
// ======================================

export function initializeRubyKillHistory() {
    world.afterEvents.entityDie.subscribe(registerEnemyDeath);

    // Auto-registro del rayo de guardianes Ruby: asi no hace
    // falta editar main.js a mano (idempotente si tambien
    // se llama desde main.js).
    initializeRubyGuardianBeam();
    initializeHermanasBoss();

    console.warn(
        "[Orespawn] Historial de bajas de Ruby inicializado."
    );
}
