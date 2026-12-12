import { system, EntityDamageCause } from "@minecraft/server";

const DEFAULTS = {
    damage: 1,
    interval: 20,
    duration: 100,
    particles: [
        "minecraft:mobspell_emitter",
        "minecraft:basic_smoke_particle"
    ],
    initialParticles: 12,
    tickParticles: 4
};

const activeToxins = new Map();

let toxinIntervalId;

function spawnToxinParticles(target, toxin, amount) {
    if (!target?.isValid) return;

    const location = target.location;

    for (let i = 0; i < amount; i++) {
        const position = {
            x: location.x + (Math.random() - 0.5) * 1.2,
            y: location.y + Math.random() * 1.8,
            z: location.z + (Math.random() - 0.5) * 1.2
        };

        for (const particle of toxin.particles) {
            try {
                target.dimension.spawnParticle(particle, position);
            } catch {}
        }
    }
}

function applyToxinDamage(toxin) {
    const target = toxin.target;

    if (!target?.isValid) return;

    try {
        const options = {
            cause: EntityDamageCause.magic
        };

        if (toxin.attacker?.isValid) {
            options.damagingEntity = toxin.attacker;
        }

        target.applyDamage(toxin.damage, options);

        spawnToxinParticles(
            target,
            toxin,
            toxin.tickParticles
        );
    } catch (error) {
        console.warn(`[Orespawn Toxina] Error: ${error}`);
    }
}

function startToxinController() {
    if (toxinIntervalId !== undefined) return;

    toxinIntervalId = system.runInterval(() => {
        const now = system.currentTick;

        for (const [targetId, toxin] of activeToxins) {
            if (!toxin.target?.isValid || now >= toxin.expiresAt) {
                activeToxins.delete(targetId);
                continue;
            }

            if (now >= toxin.nextDamageAt) {
                applyToxinDamage(toxin);
                toxin.nextDamageAt = now + toxin.interval;
            }
        }

        if (activeToxins.size === 0) {
            system.clearRun(toxinIntervalId);
            toxinIntervalId = undefined;
        }
    }, 1);
}

export function applyToxina(target, options = {}) {
    if (!target?.isValid) return false;
    if (target.typeId === "minecraft:player") return false;

    const config = {
    ...DEFAULTS,
    ...options,
    attacker: options.attacker
};

    const now = system.currentTick;
    const existing = activeToxins.get(target.id);

    if (existing) {
        existing.expiresAt = now + config.duration;
        existing.attacker = config.attacker;
        existing.damage = config.damage;
        existing.interval = config.interval;
        existing.particles = config.particles;
        existing.tickParticles = config.tickParticles;

        return true;
    }

    const toxin = {
        target,
        attacker: config.attacker,
        damage: config.damage,
        interval: config.interval,
        duration: config.duration,
        expiresAt: now + config.duration,
        nextDamageAt: now + config.interval,
        particles: config.particles,
        tickParticles: config.tickParticles
    };

    activeToxins.set(target.id, toxin);

    spawnToxinParticles(
        target,
        toxin,
        config.initialParticles
    );

    startToxinController();

    return true;
}

export function clearToxina(target) {
    if (!target) return;

    activeToxins.delete(target.id);

    if (activeToxins.size === 0 && toxinIntervalId !== undefined) {
        system.clearRun(toxinIntervalId);
        toxinIntervalId = undefined;
    }
}

export function getActiveToxinaCount() {
    return activeToxins.size;
}