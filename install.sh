#!/bin/bash

PKG_DIR=$(pwd)/pkg
PLUGIN_ID="kwin-simple-gaps"
KTOOL="kpackagetool6"

echo "Installing kwin-simple-gaps script..."

$KTOOL --type KWin/Script --upgrade "$PKG_DIR" 2>/dev/null || \
$KTOOL --type KWin/Script --install "$PKG_DIR"

echo "Installed. You may need to disable/reenable the script in System Settings to see changes,"
echo "    or run: 'qdbus org.kde.KWin /KWin reconfigure'"
