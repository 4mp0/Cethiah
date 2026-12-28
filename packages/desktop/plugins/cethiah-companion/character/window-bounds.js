const EDGE_GAP = 22;

function fitWindowBounds(current, width, height, displays) {
    const initialized = current.x !== -1 || current.y !== -1;
    const centerX = initialized ? current.x + current.width / 2 : NaN;
    const centerY = initialized ? current.y + current.height / 2 : NaN;
    const display = displays.find((item) => initialized && centerX >= item.workX && centerX < item.workX + item.workWidth && centerY >= item.workY && centerY < item.workY + item.workHeight)
        || displays.find((item) => item.primary)
        || displays[0];
    if (!display) return { x: initialized ? current.x : 40, y: initialized ? current.y : 40, width, height };
    width = Math.min(width, display.workWidth);
    height = Math.min(height, display.workHeight);
    const gapX = Math.min(EDGE_GAP, Math.floor((display.workWidth - width) / 2));
    const gapY = Math.min(EDGE_GAP, Math.floor((display.workHeight - height) / 2));
    const left = display.workX + gapX;
    const top = display.workY + gapY;
    const maxX = Math.max(left, display.workX + display.workWidth - width - gapX);
    const maxY = Math.max(top, display.workY + display.workHeight - height - gapY);
    if (!initialized) return { x: maxX, y: maxY, width, height };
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
