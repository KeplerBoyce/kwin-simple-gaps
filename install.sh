#!/bin/bash

PKG_DIR=$(pwd)
PLUGIN_ID="kwin-simple-gaps"
KTOOL="kpackagetool6"
SCRIPT_PATH="/home/kepler/.local/share/kwin/scripts/$PLUGIN_ID"

echo "--- [Removing existing script]"

$KTOOL --type=KWin/Script --remove "$PLUGIN_ID"

echo "--- [Deleting script directory]"

if [ -d "$SCRIPT_PATH" ]; then
    rm -r "$SCRIPT_PATH"
fi

echo "--- [Installing script]"

$KTOOL --type=KWin/Script --install "$PKG_DIR"

./reload.sh
