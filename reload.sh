#!/bin/bash

qdbus org.kde.KWin /Scripting org.kde.kwin.Scripting.unloadScript "kwin-simple-gaps"
qdbus org.kde.KWin /KWin reconfigure
qdbus org.kde.KWin /Scripting org.kde.kwin.Scripting.loadScript "kwin-simple-gaps" 2&>/dev/null
