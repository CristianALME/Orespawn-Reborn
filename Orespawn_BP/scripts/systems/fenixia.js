
import { world, system } from "@minecraft/server";

const SANCTUARY_ID = "orespawn:fenixia_sanctuary";
const SIGIL_ID = "orespawn:fenixia_summoning_sigil";
const FENIXIA_ID = "orespawn:fenixia";

const PHASE_TWO_TAG = "orespawn:fenixia_phase_two";

const CONFIG = {
    patrolRadius: 9,
    patrolHeight: 2.5,
    patrolSpeed: 0.125,
    chaseSpeed: 0.21,
    acceleration: 0.22,

    attackRange: 3.5,
    attackCooldown: 30,
    aggroDuration: 600,
    maxChaseDistance: 48,

    normalDamage: 18,
    phaseTwoDamage: 26
};

const fenixias = new Map();

let currentTick = 0;

function distance(a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dz = b.z - a.z;

    return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

function createWaypoint(state) {
    const angle = Math.random() * Math.PI * 2;
    const radius = 3 + Math.random() * CONFIG.patrolRadius;

    state.waypoint = {
        x: state.anchor.x + Math.cos(angle) * radius,
        y: state.anchor.y + CONFIG.patrolHeight +
            (Math.random() * 2 - 1),
        z: state.anchor.z + Math.sin(angle) * radius
    };

    state.waypointTimer = 100;
}

function registerFenixia(entity) {
    if (fenixias.has(entity.id)) return;

    const location = entity.location;

    const state = {
        entity,
        anchor: {
            x: location.x,
            y: location.y,
            z: location.z
        },
        waypoint: null,
        waypointTimer: 0,
        target: undefined,
        aggroRemaining: 0,
        attackCooldown: 0
    };

    createWaypoint(state);
    fenixias.set(entity.id, state);

    console.warn("[Orespawn] Fénixia registrada en el controlador.");
}


function steer(entity, destination, speed, stopDistance = 0) {
    const location = entity.location;

    const dx = destination.x - location.x;
    const dy = destination.y - location.y;
    const dz = destination.z - location.z;

    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);

    // Girar hacia el destino.
    if (dist > 0.5) {
        try {
            entity.lookAt({
                x: destination.x,
                y: destination.y,
                z: destination.z
            });
        } catch (error) {
            // Evitar interrumpir el movimiento si falla la rotación.
        }
    }

    let desired = { x: 0, y: 0, z: 0 };

    if (dist > stopDistance && dist > 0.001) {
        const adjustedSpeed = Math.min(speed, dist * 0.08);

        desired = {
            x: (dx / dist) * adjustedSpeed,
            y: (dy / dist) * adjustedSpeed,
            z: (dz / dist) * adjustedSpeed
        };
    }

    const velocity = entity.getVelocity();

    entity.applyImpulse({
        x: (desired.x - velocity.x) * CONFIG.acceleration,
        y: (desired.y - velocity.y) * CONFIG.acceleration,
        z: (desired.z - velocity.z) * CONFIG.acceleration
    });
}


function updatePatrol(state) {
    const entity = state.entity;

    state.waypointTimer--;

    if (
        !state.waypoint ||
        state.waypointTimer <= 0 ||
        distance(entity.location, state.waypoint) < 2
    ) {
        createWaypoint(state);
    }

    steer(entity, state.waypoint, CONFIG.patrolSpeed, 0.8);
}

function updateCombat(state) {
    const entity = state.entity;
    const target = state.target;

    if (!target || !target.isValid) {
        state.target = undefined;
        return false;
    }

    if (target.dimension.id !== entity.dimension.id) {
        state.target = undefined;
        return false;
    }

    const dist = distance(entity.location, target.location);

    if (dist > CONFIG.maxChaseDistance || state.aggroRemaining <= 0) {
        state.target = undefined;
        return false;
    }

    state.aggroRemaining--;

    const destination = {
        x: target.location.x,
        y: target.location.y + 2.2,
        z: target.location.z
    };

    if (dist > CONFIG.attackRange) {
        steer(entity, destination, CONFIG.chaseSpeed, 2.5);
    } else {
        steer(entity, destination, 0.04, 2.5);
    }

    if (state.attackCooldown > 0) {
        state.attackCooldown--;
    }

    if (dist <= CONFIG.attackRange && state.attackCooldown <= 0) {
        const damage = entity.hasTag(PHASE_TWO_TAG)
            ? CONFIG.phaseTwoDamage
            : CONFIG.normalDamage;

        try {
            target.applyDamage(damage);
            state.attackCooldown = CONFIG.attackCooldown;
        } catch (error) {
            console.warn("[Orespawn] Error atacando con Fénixia: " + error);
        }
    }

    return true;
}

function updateFenixia() {
    currentTick++;

    for (const dimensionId of [
        "overworld",
        "nether",
        "the_end"
    ]) {
        let dimension;

        try {
            dimension = world.getDimension(dimensionId);
        } catch {
            continue;
        }

        let entities;

        try {
            entities = dimension.getEntities({ type: FENIXIA_ID });
        } catch {
            continue;
        }

        for (const entity of entities) {
            registerFenixia(entity);
        }
    }

    for (const [id, state] of fenixias) {
        const entity = state.entity;

        try {
            if (!entity.isValid) {
                fenixias.delete(id);
                continue;
            }

            if (state.target) {
                if (updateCombat(state)) continue;
            }

            updatePatrol(state);

        } catch (error) {
            console.warn(
                "[Orespawn] Error controlando el vuelo de Fénixia: " + error
            );
        }
    }
}

export function initializeFenixia() {

    // Segunda fase: 50% de vida.
    world.afterEvents.entityHealthChanged.subscribe((event) => {
        const entity = event.entity;

        if (
            entity.typeId !== FENIXIA_ID ||
            event.newValue > 600 ||
            entity.hasTag(PHASE_TWO_TAG)
        ) return;

        try {
            entity.addTag(PHASE_TWO_TAG);
            entity.triggerEvent("orespawn:enter_phase_two");

            console.warn("[Orespawn] ¡Fénixia ha entrado en su segunda fase!");
        } catch (error) {
            console.warn("[Orespawn] Error activando segunda fase: " + error);
        }
    });

    // Identificar al jugador que provoca a Fénixia.
    world.afterEvents.entityHurt.subscribe((event) => {
        const entity = event.hurtEntity;

        if (entity.typeId !== FENIXIA_ID) return;

        const attacker = event.damageSource.damagingEntity;

        if (!attacker || attacker.typeId !== "minecraft:player") return;

        try {
            registerFenixia(entity);

            const state = fenixias.get(entity.id);

            state.target = attacker;
            state.aggroRemaining = CONFIG.aggroDuration;

            console.warn("[Orespawn] Fénixia ha identificado a su atacante.");
        } catch (error) {
            console.warn("[Orespawn] Error identificando atacante: " + error);
        }
    });

    // Invocación desde el santuario.
    world.afterEvents.playerInteractWithBlock.subscribe((event) => {
        if (!event.isFirstEvent || event.block.typeId !== SANCTUARY_ID) return;
        if (event.beforeItemStack?.typeId !== SIGIL_ID) return;

        const { player, block } = event;
        const dimension = player.dimension;

        const location = {
            x: block.location.x + 0.5,
            y: block.location.y + 4,
            z: block.location.z + 0.5
        };

        const existing = dimension.getEntities({
            type: FENIXIA_ID
        });

        if (existing.length > 0) {
            player.sendMessage("Fénixia ya está presente cerca de este santuario.");
            return;
        }

        try {
            const entity = dimension.spawnEntity(FENIXIA_ID, location);

            registerFenixia(entity);

            player.sendMessage("El santuario despierta a Fénixia.");
        } catch (error) {
            console.warn("[Orespawn] No se pudo invocar a Fénixia: " + error);
            player.sendMessage("El santuario no pudo invocar a Fénixia.");
        }
    });

    // Control de vuelo continuo.
    system.runInterval(updateFenixia, 1);

    console.warn("[Orespawn] Controlador de Fénixia inicializado.");
}
