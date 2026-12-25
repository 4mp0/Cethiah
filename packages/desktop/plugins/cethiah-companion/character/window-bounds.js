const EDGE_GAP = 22;

function fitWindowBounds(current, width, height, displays, random = false) {
    const initialized = current.x !== -1 || current.y !== -1;
    const centerX = initialized ? current.x + current.width / 2 : NaN;
    const centerY = initialized ? current.y + current.height / 2 : NaN;
    const display = displays.find((item) => initialized && centerX >= item.workX && centerX < item.workX + item.workWidth && centerY >= item.workY && centerY < item.workY + item.workHeight)
        || displays.find((item) => item.primary)
        || displays[0];
    if (!display) return { x: Math.max(40, current.x), y: Math.max(40, current.y), width, height };
    const left = display.workX + EDGE_GAP;
    const top = display.workY + EDGE_GAP;
    const maxX = Math.max(left, display.workX + display.workWidth - width - EDGE_GAP);
    const maxY = Math.max(top, display.workY + display.workHeight - height - EDGE_GAP);
    if (!initialized) return { x: maxX, y: maxY, width, height };
    if (random) return { x: left + Math.random() * (maxX - left), y: top + Math.random() * (maxY - top), width, height };
    const rightGap = display.workX + display.workWidth - (current.x + current.width);
    const bottomGap = display.workY + display.workHeight - (current.y + current.height);
    return {
        x: rightGap >= -8 && rightGap <= 48 ? maxX : Math.max(left, Math.min(maxX, current.x)),
        y: bottomGap >= -8 && bottomGap <= 48 ? maxY : Math.max(top, Math.min(maxY, current.y)),
        width,
        height,
    };
}

module.exports = { fitWindowBounds };
