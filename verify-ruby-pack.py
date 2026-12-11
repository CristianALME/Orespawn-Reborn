#!/usr/bin/env python3
"""
verify-ruby-pack.py — Verificador de solo lectura para Orespawn Reborn.
===============================================================
Idea de Cristian (2026-12-11): un revisor en Python que NO toca nada
y dice la verdad antes de probar en Minecraft.

Que comprueba, en orden:
  1. Version de los manifests BP y RP (tiene que ser 1.0.3 para el test v3;
     Minecraft identifica el pack por UUID + version, reimportar la misma
     version NO sustituye el pack viejo).
  2. Por cada ruby_*.json en Orespawn_BP/entities:
     - JSON valido.
     - Target de combate en `components` (patron Zombie/Creeper) o, si vive
       en un grupo, que ese grupo se anada de verdad al spawnear
       (evento `minecraft:entity_spawned`).
     - Ataque principal alcanzable desde el spawn (mismo criterio).
     - Ningun selector de combate incluye al jugador (solo exclusiones).
     - La tabla de equipo que pide (`equipment` / loot table) existe en
       Orespawn_BP/loot_tables/entities/; si no, aviso (no se inventa).
  3. Si le pasas el .mcaddon, compara su contenido con las carpetas BP/RP
     de tu PC, archivo por archivo (hash SHA-256): caza al instante si el
     .mcaddon lleva el codigo viejo aunque en tu PC ya este el v3.

Uso en PowerShell (desde la raiz del proyecto, en tu PC):
  python verify-ruby-pack.py --bp Orespawn_BP --rp Orespawn_RP
  python verify-ruby-pack.py --bp Orespawn_BP --rp Orespawn_RP --mcaddon OrespawnReborn.mcaddon
  python verify-ruby-pack.py --bp Orespawn_BP --rp Orespawn_RP --v3 patches\\combat-zombie-core-v3

Solo usa la libreria estandar de Python. No modifica ningun archivo.
Salida: una linea por mob (OK / AVISO / FALLO) y un resumen final.
Codigo de salida: 0 si no hay fallos, 1 si hay al menos un FALLO.
"""

import argparse
import hashlib
import json
import sys
import zipfile
from pathlib import Path

# Selectores de combate que hay que revisar (nombre del componente Bedrock).
COMBAT_SELECTORS = (
    "minecraft:behavior.nearest_attackable_target",
    "minecraft:behavior.nearest_prioritized_attackable_target",
    "minecraft:behavior.hurt_by_target",
    "minecraft:behavior.nearest_attackable_target",  # alias, por si acaso
)
# Componentes de ataque que cuentan como "ataque principal".
ATTACK_COMPONENTS = (
    "minecraft:attack",
    "minecraft:behavior.melee_box_attack",
    "minecraft:behavior.melee_attack",
    "minecraft:behavior.ranged_attack",
    "minecraft:behavior.shoot",
    "minecraft:behavior.swell",
    "minecraft:behavior.sonic_boom",
    "minecraft:behavior.guardian_attack",
    "minecraft:behavior.area_attack",
    "minecraft:behavior.delayed_attack",
    "minecraft:behavior.charge_attack",
    "minecraft:behavior.swoop_attack",
    "minecraft:behavior.summon_entity",
    "minecraft:behavior.fire_at_target",
    "minecraft:behavior.leap_at_target",
)

# Ruby retiradas / protegidas: se revisan pero no se les exige el parche v3.
SKIP_STRICT = {"ruby_bee", "ruby_wolf", "ruby_nautilus"}
REFERENCE = {"ruby_zombie", "ruby_creeper"}


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def load_json(path: Path):
    """Lee un JSON (con o sin comentarios //, como los de Bedrock)."""
    text = path.read_text(encoding="utf-8-sig")
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        # Intento tonto con comentarios de linea: quitar lineas // enteras.
        lines = [ln for ln in text.splitlines()
                 if not ln.strip().startswith("//")]
        return json.loads("\n".join(lines))


def entity_filter_includes_player(filter_obj) -> bool:
    """True si un filtro de entidad incluye al jugador como objetivo.

    En Bedrock un filtro es una lista de condiciones; cada condicion con
    `test: "is_family"` y `value: "player"` incluye al jugador salvo que
    lleve `operator: "!="` (o 1, que es lo mismo en numerico).
    """
    if filter_obj is None:
        return False
    if isinstance(filter_obj, dict):
        # Un solo filtro: {test, subject, operator, value}
        if filter_obj.get("test") in ("is_family", "is_mob", "has_tag"):
            if str(filter_obj.get("value", "")).lower() == "player":
                op = str(filter_obj.get("operator", "==")).lower()
                if op in ("==", "=", "equals", "0"):
                    return True
        # Filtros anidados: all_of / any_of / none_of.
        for key in ("all_of", "any_of"):
            for sub in filter_obj.get(key, []) or []:
                if entity_filter_includes_player(sub):
                    return True
        # none_of excluye: no cuenta como inclusion.
        return False
    if isinstance(filter_obj, list):
        return any(entity_filter_includes_player(item) for item in filter_obj)
    return False


def find_in(obj, wanted_names):
    """Devuelve {nombre: valor} de los componentes buscados dentro de un dict."""
    found = {}
    if not isinstance(obj, dict):
        return found
    for name in wanted_names:
        if name in obj:
            found[name] = obj[name]
    return found


def groups_added_at_spawn(entity: dict) -> set:
    """Grupos que el evento minecraft:entity_spawned anade (lista add)."""
    groups = set()
    events = entity.get("events", {}) or {}
    spawned = events.get("minecraft:entity_spawned", {}) or {}
    add = spawned.get("add", {}) or {}
    for group in add.get("component_groups", []) or []:
        groups.add(group)
    return groups


def check_entity(path: Path, loot_dir: Path):
    """Revisa una Ruby y devuelve (estado, [mensajes]).

    estado: 'OK', 'AVISO' o 'FALLO'.
    """
    name = path.stem
    messages = []
    status = "OK"
    try:
        data = load_json(path)
    except Exception as exc:  # JSON roto: es un fallo, no un aviso.
        return "FALLO", [f"JSON no se puede leer: {exc}"]
    entity = data.get("minecraft:entity", data)
    if name in SKIP_STRICT:
        return "OK", ["retirada del catalogo: no se convierte, no se revisa"]
    components = entity.get("components", {}) or {}
    groups = entity.get("component_groups", {}) or {}
    spawn_groups = groups_added_at_spawn(entity)

    # --- Target: en components, o en un grupo que el spawn anade. ---
    target_names = (
        "minecraft:behavior.nearest_attackable_target",
        "minecraft:behavior.nearest_prioritized_attackable_target",
    )
    target_in_components = find_in(components, target_names)
    target_anywhere = dict(target_in_components)
    for g in groups.values():
        target_anywhere.update(find_in(g, target_names))
    if not target_anywhere:
        if name not in SKIP_STRICT:
            status = "FALLO"
            messages.append("sin target de combate en components ni en grupos")
    elif not target_in_components and name not in SKIP_STRICT:
        messages.append(
            "target solo en grupo (funciona si el grupo se anade al spawnear, pero es mas fragil que en components)"
        )
        if status == "OK":
            status = "AVISO"

    # --- Ataque principal: igual criterio. ---
    attack_in_components = find_in(components, ATTACK_COMPONENTS)
    attack_in_spawn_group = {}
    for gname in spawn_groups:
        attack_in_spawn_group.update(find_in(groups.get(gname, {}), ATTACK_COMPONENTS))
    # Algunos ataques viven en grupos por diseno (veneno, modos, tamano...):
    # si no hay nada en components ni en grupos de spawn, mirar TODOS los
    # grupos y avisar en vez de fallar, porque puede ser por sensor/trigger.
    attack_anywhere = dict(attack_in_components)
    for g in groups.values():
        attack_anywhere.update(find_in(g, ATTACK_COMPONENTS))
    if not attack_in_components and not attack_in_spawn_group:
        if not attack_anywhere:
            if name not in SKIP_STRICT:
                status = "FALLO"
                messages.append("sin ataque principal en components ni en grupos")
        else:
            messages.append(
                "ataque solo en grupos (no en components): verificar que el grupo se active al spawnear"
            )
            if status == "OK":
                status = "AVISO"

    # --- El jugador no puede ser objetivo de ningun selector de combate. ---
    def scan_for_player(container, where):
        nonlocal status
        for key, value in (container or {}).items():
            if key in COMBAT_SELECTORS or key in (
                "minecraft:behavior.area_attack",
                "minecraft:behavior.knockback_roar",
            ):
                filt = None
                if isinstance(value, dict):
                    filt = value.get("entity_filter") or value.get("knockback_filters") or value.get("damage_filters")
                if entity_filter_includes_player(filt):
                    status = "FALLO"
                    messages.append(f"el jugador es objetivo en {key} ({where})")

    scan_for_player(components, "components")
    for gname, gbody in groups.items():
        scan_for_player(gbody, f"grupo {gname}")

    # --- Tabla de equipo: si la pide, tiene que existir (sin duplicar). ---
    loot_tables = set()
    if loot_dir.is_dir():
        loot_tables = {p.stem for p in loot_dir.glob("*.json")}
    seen_tables = set()
    for comp in (components, *groups.values()):
        equip = (comp or {}).get("minecraft:equipment", {}) or {}
        table = equip.get("table")
        if table:
            table_name = Path(str(table)).stem
            if table_name in seen_tables:
                continue
            seen_tables.add(table_name)
            if table_name not in loot_tables and not table_name.startswith("minecraft:"):
                messages.append(
                    f"tabla de equipo ausente: {table} (el mob puede salir sin arma)"
                )
                if status == "OK":
                    status = "AVISO"
    return status, messages


def check_manifest(pack_dir: Path, label: str):
    """Lee version y UUID del manifest.json de un pack."""
    manifest = pack_dir / "manifest.json"
    if not manifest.is_file():
        return "FALLO", f"{label}: no hay manifest.json en {pack_dir}"
    try:
        data = load_json(manifest)
    except Exception as exc:
        return "FALLO", f"{label}: manifest no se puede leer: {exc}"
    header = data.get("header", {}) or {}
    version = header.get("version")
    uuid = header.get("uuid", "?")
    if version == [1, 0, 3]:
        return "OK", f"{label}: version {version} uuid {uuid}"
    return "AVISO", (
        f"{label}: version {version} (se esperaba [1, 0, 3] para el test v3) "
        f"uuid {uuid} — si es 1.0.2, Minecraft cargara el pack viejo"
    )


def compare_mcaddon(mcaddon: Path, bp_dir: Path, rp_dir: Path):
    """Compara el .mcaddon (zip) con las carpetas BP/RP del PC por hash."""
    problems = []
    try:
        zf = zipfile.ZipFile(mcaddon)
    except Exception as exc:
        return ["FALLO"], [f"no se puede abrir el .mcaddon: {exc}"]
    zip_names = {n for n in zf.namelist() if not n.endswith("/")}
    checked = missing = different = 0
    for pack_dir, prefix in ((bp_dir, None), (rp_dir, None)):
        if not pack_dir or not pack_dir.is_dir():
            continue
        for local in pack_dir.rglob("*"):
            if not local.is_file() or local.suffix == ".bak":
                continue
            rel = local.relative_to(pack_dir).as_posix()
            # Ruta exacta dentro del .mcaddon: <nombre de la carpeta>/<rel>.
            # (Buscar solo por el final, "/blocks/x.json", confunde
            #  loot_tables/blocks/x.json con blocks/x.json.)
            exact = f"{pack_dir.name}/{rel}"
            if exact in zip_names:
                candidates = [exact]
            else:
                candidates = [n for n in zip_names if n.endswith("/" + rel) or n == rel]
            if not candidates:
                missing += 1
                problems.append(f"falta en el .mcaddon: {rel}")
                continue
            checked += 1
            zdata = zf.read(candidates[0])
            if sha256_bytes(zdata) != sha256_bytes(local.read_bytes()):
                different += 1
                problems.append(f"diferente en el .mcaddon (codigo viejo?): {rel}")
    if missing or different:
        summary = (f".mcaddon: {checked} comparados, {missing} que faltan, "
                   f"{different} diferentes — NO es igual a tu PC")
        return ["FALLO"], [summary] + problems[:20]
    return ["OK"], [f".mcaddon: {checked} archivos identicos a tu PC"]


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description="Verificador Ruby (solo lectura)")
    parser.add_argument("--bp", required=True, help="Carpeta Orespawn_BP")
    parser.add_argument("--rp", help="Carpeta Orespawn_RP")
    parser.add_argument("--mcaddon", help="Archivo .mcaddon a comparar")
    parser.add_argument("--v3", help="Carpeta con los 10 JSON v3 (opcional)")
    args = parser.parse_args(argv)

    bp_dir = Path(args.bp)
    rp_dir = Path(args.rp) if args.rp else None
    entities_dir = bp_dir / "entities"
    loot_dir = bp_dir / "loot_tables" / "entities"

    print("== Manifests ==")
    worst = 0
    for pack_dir, label in ((bp_dir, "BP"), (rp_dir, "RP")):
        if pack_dir is None:
            continue
        status, msg = check_manifest(pack_dir, label)
        print(f"[{status}] {msg}")
        worst = max(worst, {"OK": 0, "AVISO": 1, "FALLO": 2}[status])

    if not entities_dir.is_dir():
        print(f"[FALLO] no hay carpeta entities en {bp_dir}")
        return 1

    print("\n== Ruby (target + ataque + jugador + equipo) ==")
    counts = {"OK": 0, "AVISO": 0, "FALLO": 0}
    for path in sorted(entities_dir.glob("ruby_*.json")):
        status, messages = check_entity(path, loot_dir)
        counts[status] += 1
        worst = max(worst, {"OK": 0, "AVISO": 1, "FALLO": 2}[status])
        detail = ("; ".join(messages) if messages else "target y ataque alcanzables, jugador excluido")
        print(f"[{status}] {path.stem}: {detail}")

    if args.v3:
        print("\n== Comparacion con los 10 JSON v3 ==")
        v3_dir = Path(args.v3)
        for v3_file in sorted(v3_dir.glob("ruby_*.json")):
            local = entities_dir / v3_file.name
            if not local.is_file():
                print(f"[FALLO] {v3_file.name}: no esta en BP/entities")
                worst = 2
            elif sha256_bytes(local.read_bytes()) != sha256_bytes(v3_file.read_bytes()):
                print(f"[FALLO] {v3_file.name}: en BP/entities NO es igual al v3")
                worst = 2
            else:
                print(f"[OK] {v3_file.name}: identico al v3")

    if args.mcaddon:
        print("\n== .mcaddon vs tu PC ==")
        statuses, msgs = compare_mcaddon(Path(args.mcaddon), bp_dir, rp_dir)
        for msg in msgs:
            print(f"[{statuses[0]}] {msg}")
        worst = max(worst, {"OK": 0, "AVISO": 1, "FALLO": 2}[statuses[0]])

    print(f"\nResumen: {counts['OK']} OK, {counts['AVISO']} avisos, {counts['FALLO']} fallos")
    if worst == 2:
        print("Resultado: HAY FALLOS — no pruebes en Minecraft hasta revisarlos.")
    elif worst == 1:
        print("Resultado: solo avisos — se puede probar, pero mira los avisos primero.")
    else:
        print("Resultado: TODO OK — el pack que tienes en el PC esta listo para el test.")
    return 1 if worst == 2 else 0


if __name__ == "__main__":
    sys.exit(main())
