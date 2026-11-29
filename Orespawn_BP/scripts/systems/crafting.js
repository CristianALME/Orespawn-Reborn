// Shared inventory helpers used by the processing system.

export function getPlayerContainer(player) {
    const inventory = player.getComponent("minecraft:inventory");
    return inventory?.container;
}

export function countItem(player, itemId) {
    const container = getPlayerContainer(player);

    if (!container) return 0;

    let total = 0;

    for (let slot = 0; slot < container.size; slot++) {
        const item = container.getItem(slot);

        if (item?.typeId === itemId) {
            total += item.amount;
        }
    }

    return total;
}
