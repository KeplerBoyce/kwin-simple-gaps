const GAP = 14;

// Helper for debug logs that can be grepped easily
function log(str) {
    print(`[kwin-simple-gaps] ${str}`)
}

// Bitvector of | maximized | bottom | top | right | left |
const TileMode = {
    Floating: 0,
    Left: 1,
    Right: 2,
    Top: 4,
    Bottom: 8,
    TopLeft: 5,
    TopRight: 6,
    BottomLeft: 9,
    BottomRight: 10,
    Maximize: 16,
};

let hSplit = null;
let vSplit = null;

// List of clients:
// {
//     client: Client,
//     mode: TileMode,
// }
const clients = [];

// True when a client is being resized
let clientResizing = false;

// Set hSplit and vSplit if they haven't been set yet
function setSplits(client, tileMode) {
    const area = workspace.clientArea(KWin.MaximizeArea, client);

    if (vSplit === null && tileMode & (TileMode.Left | TileMode.Right)) {
        vSplit = area.x + area.width / 2;
    }
    if (hSplit === null && tileMode & (TileMode.Top | TileMode.Bottom)) {
        hSplit = area.y + area.height / 2;
    }
}

// Add this client to clients map to keep track of state, returns new tileMode
function addToState(client, tileMode) {
    // Check if client already exists in clients list
    for (const existingClient of clients) {
        if (existingClient.client !== client) {
            continue;
        }
        // If we're making this window maximized or floating, handle separately
        if (tileMode === TileMode.Maximize) {
            existingClient.mode = TileMode.Maximize;
            log(`set state for client ${client.caption}, maximize`);
            return TileMode.Maximize;
        } else if (tileMode === TileMode.Floating) {
            existingClient.mode = TileMode.Floating;
            log(`set state for client ${client.caption}, floating`);
            return TileMode.Floating;
        }
        // Otherwise, set tile mode
        if (tileMode === TileMode.Left) {
            // Force left if already partially left
            if (existingClient.mode & TileMode.Left) {
                existingClient.mode = TileMode.Left;
            } else {
                existingClient.mode &= ~TileMode.Right;
                existingClient.mode |= TileMode.Left;
            }
        } else if (tileMode === TileMode.Right) {
            // Force right if already partially right
            if (existingClient.mode & TileMode.Right) {
                existingClient.mode = TileMode.Right;
            } else {
                existingClient.mode &= ~TileMode.Left;
                existingClient.mode |= TileMode.Right;
            }
        } else if (tileMode === TileMode.Top) {
            // Force top if already partially top
            if (existingClient.mode & TileMode.Top) {
                existingClient.mode = TileMode.Top;
            } else {
                existingClient.mode &= ~TileMode.Bottom;
                existingClient.mode |= TileMode.Top;
            }
        } else if (tileMode === TileMode.Bottom) {
            // Force bottom if already partially bottom
            if (existingClient.mode & TileMode.Bottom) {
                existingClient.mode = TileMode.Bottom;
            } else {
                existingClient.mode &= ~TileMode.Top;
                existingClient.mode |= TileMode.Bottom;
            }
        }
        log(`set state for client ${client.caption}, tilemode=${existingClient.mode}`);
        return existingClient.mode;
    }
    // If not found, add this client
    clients.push({
        client: client,
        mode: tileMode,
    });
    log(`added state for client ${client.caption}, tilemode=${tileMode}`);
    return tileMode;
}

// Update geometry for this client based on tiling mode
function updateGeometry(client, tileMode) {
    if (client.specialWindow || client.resourceClass === "plasmashell") {
        return;
    }

    // Get maximum area rect for computing other values
    const area = workspace.clientArea(KWin.MaximizeArea, client);

    // If maximized, add gap on all sides
    if (tileMode === TileMode.Maximize) {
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
    const rightX = vSplit + 0.5 * GAP;
    const bottomY = hSplit + 0.5 * GAP;
    const fullWidth = area.width - 2 * GAP;
    const fullHeight = area.height - 2 * GAP;
    const leftWidth = (vSplit - area.x) - 1.5 * GAP;
    const topHeight = (hSplit - area.y) - 1.5 * GAP;
    const rightWidth = (area.x + area.width - vSplit) - 1.5 * GAP;
    const bottomHeight = (area.y + area.height - hSplit) - 1.5 * GAP;

    // If floating, place in center of screen with half width and half height
    if (tileMode === TileMode.Floating) {
        client.frameGeometry = {
            x: area.x + area.width / 4,
            y: area.y + area.height / 4,
            width: area.width / 2,
            height: area.height / 2,
        };
        return;
    }

    // Default geometry (half width/height centered in screen
    let geometry = {
        x: leftX,
        y: topY,
        width: fullWidth,
        height: fullHeight,
    };
    
    // Adjust geometry according to tile mode
    if (tileMode & TileMode.Left) {
        geometry.width = leftWidth;
    }
    if (tileMode & TileMode.Right) {
        geometry.x = rightX;
        geometry.width = rightWidth;
    }
    if (tileMode & TileMode.Top) {
        geometry.height = topHeight;
    }
    if (tileMode & TileMode.Bottom) {
        geometry.y = bottomY;
        geometry.height = bottomHeight;
    }
    client.frameGeometry = geometry;
}

// Handler for resizing windows (updating geometry of other windows)
function resizeHandler(client) {
    // Avoid infinite looping
    if (clientResizing) {
        log("Tried resize, clientResizing=true");
        return;
    }
    log(`Called resize handler, client: ${client.caption}`);
    clientResizing = true;

    // Get tiling mode of this client
    let tileMode = null;
    for (const existingClient of clients) {
        if (existingClient.client === client) {
            tileMode = existingClient.mode;
        }
    }
    log(`tileMode: ${tileMode}`);
    // If tileMode is null or floating, do nothing
    if (tileMode === null || tileMode === TileMode.Floating) {
        // Remember to release before returning
        clientResizing = false;
        return;
    }
    // Figure out which directions we need to update sizes in
    let updateLR = (tileMode & (TileMode.Left | TileMode.Right));
    let updateTB = (tileMode & (TileMode.Top | TileMode.Bottom));
    const area = client.frameGeometry;

    // Update hSplit and/or vSplit
    if (tileMode & TileMode.Left) {
        vSplit = area.x + area.width + 0.5 * GAP;
    } else if (tileMode & TileMode.Right) {
        vSplit = area.x - 0.5 * GAP;
    }
    if (tileMode & TileMode.Top) {
        hSplit = area.y + area.height + 0.5 * GAP;
    } else if (tileMode & TileMode.Bottom) {
        hSplit = area.y - 0.5 * GAP;
    }
    log(`hSplit: ${hSplit}`);
    log(`vSplit: ${vSplit}`);

    // Update frame geometry of all other relevant clients
    for (const existingClient of clients) {
        if (existingClient === client) {
            continue;
        }
        if (updateLR && existingClient.mode & (TileMode.Left | TileMode.Right)) {
            updateGeometry(existingClient.client, existingClient.mode);
        } else if (updateTB && existingClient.mode & (TileMode.Top | TileMode.Bottom)) {
            updateGeometry(existingClient.client, existingClient.mode);
        }
    }
    log(`Finished resize handler, client: ${client.caption}`);
    clientResizing = false;
}

// Function to add resize handler
function addResizeHandler(client) {
    client.frameGeometryChanged.connect(() => resizeHandler(client));
}

// Add resize handler for existing windows
for (const client of workspace.windowList()) {
    addResizeHandler(client);
}

// Add resize handler for new windows
workspace.windowAdded.connect(addResizeHandler);

// Make sure to delete from clients list when removing a window
workspace.windowRemoved.connect((client) => {
    for (let i = 0; i < clients.length; i++) {
        if (clients[i].client === client) {
            clients.pop(i);
        }
    }
    log("Closed window, reset clientResizing");
    clientResizing = false;
});

// Shortcut handlers
function applyTiling(tileMode) {
    const client = workspace.activeWindow;
    if (!client || client.minimized) {
        return;
    }
    setSplits(client, tileMode);
    const newMode = addToState(client, tileMode);
    updateGeometry(client, newMode);
    clientResizing = false; // For safety, avoid weird failure modes
}

function setFloating() {
    const client = workspace.activeWindow;
    if (!client || client.minimized) {
        return;
    }
    addToState(client, TileMode.Floating);
    updateGeometry(client, TileMode.Floating);
    clientResizing = false; // For safety, avoid weird failure modes
}

// Little helper
function shortcut(text, keyShortcut, callback) {
    registerShortcut(text, text, keyShortcut, callback);
}

// Add shortcuts
shortcut("(Kwin Simple Gaps) Tile Left", "Meta+Left", () => applyTiling(TileMode.Left));
shortcut("(Kwin Simple Gaps) Tile Right", "Meta+Right", () => applyTiling(TileMode.Right));
shortcut("(Kwin Simple Gaps) Tile Top", "Meta+Up", () => applyTiling(TileMode.Top));
shortcut("(Kwin Simple Gaps) Tile Bottom", "Meta+Down", () => applyTiling(TileMode.Bottom));
shortcut("(Kwin Simple Gaps) Maximize", "Meta+PgUp", () => applyTiling(TileMode.Maximize));
shortcut("(Kwin Simple Gaps) Untile", "Meta+Space", () => setFloating());
