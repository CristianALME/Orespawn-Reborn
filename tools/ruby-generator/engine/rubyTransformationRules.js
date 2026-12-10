"use strict";

/**
 * ORESPAWN REBORN
 * RUBY TRANSFORMATION RULES
 *
 * Elimina transformaciones vanilla innecesarias y sus activadores.
 * Conserva los eventos y componentes que siguen teniendo otras funciones.
 */

function containsKey(node, key) {
    if (!node || typeof node !== "object") return false;

    if (Object.prototype.hasOwnProperty.call(node, key)) {
        return true;
    }

    return Object.values(node).some(value => containsKey(value, key));
}

function containsEventReference(node, eventIds) {
    if (!node || typeof node !== "object") return false;

    if (
        typeof node.event === "string" &&
        eventIds.has(node.event)
    ) {
        return true;
    }

    return Object.values(node).some(value =>
        containsEventReference(value, eventIds)
    );
}

function containsAction(node) {
    if (!node || typeof node !== "object") return false;

    const actionKeys = [
        "add",
        "remove",
        "trigger",
        "sequence",
        "randomize",
        "set_property",
        "queue_command",
        "emit",
        "play_sound",
        "die",
        "transform"
    ];

    return actionKeys.some(key =>
        Object.prototype.hasOwnProperty.call(node, key)
    );
}

function cleanAction(node, removedGroups) {
    if (Array.isArray(node)) {
        return node
            .map(item => cleanAction(item, removedGroups))
            .filter(item => item !== null);
    }

    if (!node || typeof node !== "object") {
        return node;
    }

    if (
        node.add &&
        Array.isArray(node.add.component_groups)
    ) {
        node.add.component_groups =
            node.add.component_groups.filter(
                group => !removedGroups.has(group)
            );

        if (node.add.component_groups.length === 0) {
            delete node.add.component_groups;
        }

        if (Object.keys(node.add).length === 0) {
            delete node.add;
        }
    }

    for (const key of Object.keys(node)) {
        if (key === "add" || key === "remove") continue;

        if (
            (key === "sequence" || key === "randomize") &&
            Array.isArray(node[key])
        ) {
            node[key] = node[key]
                .map(item => cleanAction(item, removedGroups))
                .filter(item => item !== null);
        } else {
            node[key] = cleanAction(node[key], removedGroups);
        }

        if (node[key] === null) {
            delete node[key];
        }
    }

    for (const key of ["add", "remove"]) {
        if (
            node[key] &&
            typeof node[key] === "object" &&
            Object.keys(node[key]).length === 0
        ) {
            delete node[key];
        }
    }

    return containsAction(node) ? node : null;
}

function removeEventReferences(node, removedEvents) {
    if (Array.isArray(node)) {
        return node
            .map(item => removeEventReferences(item, removedEvents))
            .filter(item => item !== null);
    }

    if (!node || typeof node !== "object") {
        return node;
    }

    if (
        typeof node.event === "string" &&
        removedEvents.has(node.event)
    ) {
        return null;
    }

    for (const key of Object.keys(node)) {
        const cleaned = removeEventReferences(
            node[key],
            removedEvents
        );

        if (cleaned === null) {
            delete node[key];
        } else {
            node[key] = cleaned;
        }
    }

    return node;
}

function removeEmptyObjects(node) {
    if (Array.isArray(node)) {
        return node
            .map(removeEmptyObjects)
            .filter(item => item !== null);
    }

    if (!node || typeof node !== "object") {
        return node;
    }

    for (const key of Object.keys(node)) {
        const cleaned = removeEmptyObjects(node[key]);

        if (cleaned === null) {
            delete node[key];
        } else {
            node[key] = cleaned;
        }
    }

    return Object.keys(node).length === 0 ? null : node;
}

function applyRubyTransformationRules(document) {
    if (!document || typeof document !== "object") {
        throw new TypeError("El documento debe ser un objeto.");
    }

    const output = structuredClone(document);
    const entity = output["minecraft:entity"];

    if (!entity || typeof entity !== "object") {
        throw new Error(
            "No se puede aplicar Ruby Transformation Rules: " +
            "falta minecraft:entity."
        );
    }

    const groups = entity.component_groups || {};
    const events = entity.events || {};

    const removedGroups = new Set();
    const removedEvents = new Set();
    const changes = [];

    // 1. Detectar grupos que contienen transformaciones.
    for (const [groupId, group] of Object.entries(groups)) {
        if (containsKey(group, "minecraft:transformation")) {
            removedGroups.add(groupId);
        }
    }

    if (removedGroups.size === 0) {
        return {
            document: output,
            changes
        };
    }

    for (const groupId of removedGroups) {
        delete groups[groupId];

        changes.push({
            operation: "removeTransformationGroup",
            group: groupId
        });
    }

    // 2. Eliminar referencias a grupos retirados.
    // 3. Eliminar eventos que se quedan sin acciones.
    // 4. Retirar grupos que dependían de eventos eliminados.
    let changed = true;

    while (changed) {
        changed = false;

        for (const [eventId, event] of Object.entries(events)) {
            const cleaned = cleanAction(
                event,
                removedGroups
            );

            if (cleaned === null) {
                delete events[eventId];

                if (!removedEvents.has(eventId)) {
                    removedEvents.add(eventId);
                    changes.push({
                        operation: "removeOrphanEvent",
                        event: eventId
                    });
                    changed = true;
                }
            } else {
                events[eventId] = cleaned;
            }
        }

        for (const [groupId, group] of Object.entries(groups)) {
            if (containsEventReference(group, removedEvents)) {
                delete groups[groupId];

                if (!removedGroups.has(groupId)) {
                    removedGroups.add(groupId);
                    changes.push({
                        operation: "removeDependentGroup",
                        group: groupId
                    });
                    changed = true;
                }
            }
        }
    }

    // 5. Retirar referencias a eventos eliminados en componentes
    // y grupos restantes.
    removeEventReferences(entity.components || {}, removedEvents);

    for (const group of Object.values(groups)) {
        removeEventReferences(group, removedEvents);
    }

    // 6. Retirar referencias finales a grupos eliminados.
    for (const event of Object.values(events)) {
        cleanAction(event, removedGroups);
    }

    // 7. Eliminar componentes y objetos que hayan quedado vacíos.
    if (entity.components) {
        for (const [componentId, component] of Object.entries(entity.components)) {
            const cleaned = removeEmptyObjects(component);

            if (cleaned === null) {
                delete entity.components[componentId];
            } else {
                entity.components[componentId] = cleaned;
            }
        }
    }

    for (const [groupId, group] of Object.entries(groups)) {
        const cleaned = removeEmptyObjects(group);

        if (cleaned === null) {
            delete groups[groupId];
        } else {
            groups[groupId] = cleaned;
        }
    }

    if (Object.keys(groups).length === 0) {
        delete entity.component_groups;
    }

    if (Object.keys(events).length === 0) {
        delete entity.events;
    }

    return {
        document: output,
        changes
    };
}

module.exports = {
    applyRubyTransformationRules
};
