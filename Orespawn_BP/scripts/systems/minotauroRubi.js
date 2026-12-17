import { world, system } from "@minecraft/server";
// Minotauro de Rubí: telegrafía, carga en línea recta y embiste con knockback.
const state = new Map();
export function initializeMinotauroRubi() {
  system.runInterval(() => {
    for (const dim of [world.getDimension("overworld"), world.getDimension("nether"), world.getDimension("the_end")]) {
      for (const mob of dim.getEntities({ type: "orespawn:minotauro_rubi" })) {
        if (!mob.isValid()) continue;
        const now = system.currentTick;
        let s = state.get(mob.id) ?? { next: 0, chargingUntil: 0, dir: null, hit: new Set() };
        const players = dim.getPlayers({ location: mob.location, maxDistance: 26 });
        const target = players[0];
        if (now < s.chargingUntil && s.dir) {
          mob.applyImpulse({ x: s.dir.x * 0.55, y: 0.02, z: s.dir.z * 0.55 });
          dim.spawnParticle("minecraft:basic_flame_particle", mob.location);
          for (const p of dim.getPlayers({ location: mob.location, maxDistance: 2.4 })) {
            if (!s.hit.has(p.id)) { s.hit.add(p.id); p.applyDamage(16, { cause: "entityAttack", damagingEntity: mob }); p.applyKnockback(s.dir.x, s.dir.z, 2.2, 0.7); }
          }
        } else if (mob.getProperty("orespawn:charging")) {
          mob.setProperty("orespawn:charging", false);
        } else if (target && now >= s.next) {
          const dx = target.location.x - mob.location.x, dz = target.location.z - mob.location.z;
          const dist = Math.hypot(dx, dz);
          if (dist > 6 && dist < 26) {
            s.dir = { x: dx / dist, z: dz / dist }; s.hit = new Set();
            mob.setProperty("orespawn:charging", true);
            dim.playSound("mob.ravager.roar", mob.location, { volume: 1, pitch: 0.7 });
            system.runTimeout(() => { if (mob.isValid()) { s.chargingUntil = system.currentTick + 28; } }, 16);
            s.next = now + 160;
          }
        }
        state.set(mob.id, s);
      }
    }
  }, 2);
  console.warn("[Orespawn] Minotauro de Rubí inicializado.");
}
