import { world, system } from "@minecraft/server";
// Gargola: estatua de dia (salvo si la atacan), despierta y vuela de noche.
// Lobo: mordida congela (lentitud + particulas de hielo).
export function initializeGargolaLobo() {
  system.runInterval(() => {
    const time = world.getTimeOfDay();
    const night = time >= 13000 && time <= 23000;
    for (const dim of [world.getDimension("overworld")]) {
      for (const g of dim.getEntities({ type: "orespawn:gargola_piedra_lunar" })) {
        const awake = night || g.getDynamicProperty("orespawn:provoked") === true;
        try { g.setProperty("orespawn:awake", awake); } catch {}
        if (!awake) { try { g.clearVelocity(); } catch {} }
      }
    }
  }, 20);
  world.afterEvents.entityHurt.subscribe((ev) => {
    if (ev.hurtEntity.typeId === "orespawn:gargola_piedra_lunar") ev.hurtEntity.setDynamicProperty("orespawn:provoked", true);
  });
  world.afterEvents.entityHitEntity.subscribe((ev) => {
    if (ev.damagingEntity.typeId !== "orespawn:lobo_hielo_zafiro") return;
    const t = ev.hitEntity;
    try { t.addEffect("slowness", 80, { amplifier: 2 }); } catch {}
    try { t.dimension.spawnParticle("minecraft:basic_snow_particle", t.location); } catch {}
  });
  console.warn("[Orespawn] Gargola de Piedra Lunar y Lobo de Hielo de Zafiro inicializados.");
}
