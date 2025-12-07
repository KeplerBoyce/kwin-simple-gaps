const GAP = 10;

// Bitvector of | horizontal | vertical |
const MaximizeMode = {
    None: 0,
    Vertical: 1,
    Horizontal: 2,
    Full: 3,
};

// Bitvector of | bottom | top | right | left |
const QuickTileMode = {
    Floating: 0,
    Left: 1,
    Right: 2,
    Top: 4,
    Bottom: 8,
    TopLeft: 5,
    TopRight: 6,
    BottomLeft: 9,
    BottomRight: 10,
};

function updateGeometry(client) {
    if (client.specialWindow || client.resourceClass === "plasmashell") {
        return;
    }

    // Get maximum area rect for computing other values
    const area = workspace.clientArea(KWin.MaximizeArea, client);

    // If maximized, add gap on all sides
    if (client.maximizeMode === MaximizeMode.Full) {
        client.frameGeometry = {
            x: area.x + GAP,
            y: area.y + GAP,
            width: area.width - 2 * GAP,
            height: area.height - 2 * GAP,
        };
        return;
    }

    // For convenience, figure out all of the x, y, width, height we might need
    const leftX = area.x + GAP;
    const topY = area.y + GAP;
    const rightX = area.x + (area.width / 2) + 0.5 * GAP;
    const bottomY = area.y + (area.height / 2) + 0.5 * GAP;
    const fullWidth = area.width - 2 * GAP;
    const fullHeight = area.height - 2 * GAP;
    const halfWidth = (area.width / 2) - 1.5 * GAP;
    const halfHeight = (area.height / 2) - 1.5 * GAP;

    // Default geometry
    let geometry = {
        x: leftX,
        y: topY,
        width: fullWidth,
        height: fullHeight,
    };
    
    // Adjust default geometry according to quicktile mode
    switch (client.quickTileMode) {
        case QuickTileMode.Floating:
            // Do nothing for floating windows
            return;

        case QuickTileMode.Left:
            geometry.width = halfWidth;
            break;

        case QuickTileMode.Right:
            geometry.x = rightX;
            geometry.width = halfWidth;
            break;

        case QuickTileMode.Top:
            geometry.height = halfHeight;
            break;

        case QuickTileMode.Bottom:
            geometry.y = bottomY;
            geometry.height = halfHeight;
            break;

        case QuickTileMode.TopLeft:
            geometry.width = halfWidth;
            geometry.height = halfHeight;
            break;

        case QuickTileMode.TopRight:
            geometry.x = rightX;
            geometry.width = halfWidth;
            geometry.height = halfHeight;
            break;

        case QuickTileMode.BottomLeft:
            geometry.y = bottomY;
            geometry.width = halfWidth;
            geometry.height = halfHeight;
            break;

        case QuickTileMode.BottomRight:
            geometry.x = rightX;
            geometry.y = bottomY;
            geometry.width = halfWidth;
            geometry.height = halfHeight;
            break;
    }

    // Apply new geometry
    client.frameGeometry = geometry;
}

// Event listener for maximizing windows
workspace.clientMaximizeSet.connect((client, _h, _v) => {
    updateGeometry(client);
});

// Event listeners for changing quicktile mode on windows
function addQuickTileConnection(client) {
    client.quickTileModeChanged.connect(() => {
        updateGeometry(client);
    });
}

// Add quicktile mode event listener for existing clients
for (const client of workspace.windowList()) {
    addQuickTileConnection(client);
}

// Add quicktile mode event listener for new clients
workspace.windowAdded.connect(addQuickTileConnection)
