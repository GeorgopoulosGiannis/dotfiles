--!strict
local settings: OmniWMSettings = {
    appRules = {
        {
            bundleId = "com.openai.codex",
            id = "6A31F08A-4051-4354-B439-42F4C71894A3",
            minHeight = 600,
            minWidth = 800,
        },
        {
            bundleId = "com.eltima.cmd1.pro.mas",
            id = "4BA546DA-2875-4BEF-B13F-1539E833B1A0",
            minHeight = 550,
            minWidth = 950,
        },
        {
            bundleId = "com.google.Chrome",
            id = "486CEFA6-69AA-4A3C-AF27-BCD38F4F138B",
            minHeight = 375,
            minWidth = 500,
        },
        {
            bundleId = "dev.zed.Zed",
            id = "979F05F4-FFA2-4EDD-B23F-08A9944C759F",
            minHeight = 240,
            minWidth = 360,
        },
        {
            bundleId = "com.apple.Safari",
            id = "81426D13-C1A5-475E-AFBC-00BBA05042D0",
            minHeight = 220,
            minWidth = 574,
        },
        {
            bundleId = "app.zen-browser.zen",
            id = "1CF39647-F30D-4E76-9686-79B551F1B094",
            minHeight = 495,
            minWidth = 500,
        },
        {
            bundleId = "org.mozilla.firefox",
            id = "005C00D3-F665-47F8-BDAE-D80790E9E46B",
            minHeight = 120,
            minWidth = 500,
        },
        {
            bundleId = "company.thebrowser.dia",
            id = "C21156B1-0224-4998-97E3-8F4FA65B9F3B",
            minHeight = 420,
            minWidth = 500,
        },
        {
            assignToWorkspace = "7",
            bundleId = "com.spotify.client",
            id = "2DE9390B-0DB4-4D0C-9ABA-06F76F1D4EA9",
            minHeight = 600,
            minWidth = 800,
        },
        {
            assignToWorkspace = "8",
            bundleId = "com.hnc.Discord",
            id = "AF752D95-8497-4844-BE20-4C93E73BAEF2",
            minHeight = 500,
            minWidth = 800,
        },
        {
            bundleId = "com.mitchellh.ghostty",
            id = "7876C9EF-437E-4D4F-9C27-B1B02F4AABCE",
            minHeight = 48,
            minWidth = 90,
        },
        {
            bundleId = "com.microsoft.Outlook",
            id = "8ECAB78B-BCDD-4245-BC25-1609A49B1C86",
            minHeight = 650,
            minWidth = 930,
        },
        {
            bundleId = "com.apple.MobileSMS",
            id = "552FB77D-BF0E-4737-90A6-B5BC6986C579",
            minHeight = 320,
            minWidth = 660,
        },
        {
            assignToWorkspace = "9",
            bundleId = "md.obsidian",
            id = "C712AC55-D466-41FC-908C-9AB49DCDCA1F",
        },
        {
            assignToWorkspace = "9",
            bundleId = "com.culturedcode.ThingsMac",
            id = "2FD196EF-8ED1-4BEF-818C-C7E989AE7864",
        },
        {
            assignToWorkspace = "9",
            bundleId = "net.ankiweb.launcher",
            id = "B6298D5C-C04C-40E9-A25D-03B2F8F4F6EF",
        },
        {
            assignToWorkspace = "8",
            bundleId = "com.google.Chrome.app.pommaclcbfghclhalboakcipcmmndhcj",
            id = "C85B1EBF-E626-41CE-81C8-9D91C21E4F9E",
        },
        {
            assignToWorkspace = "8",
            bundleId = "com.tinyspeck.slackmacgap",
            id = "11FC78FB-F1D1-43C1-837B-9EC6F9A07E27",
        },
        {
            assignToWorkspace = "7",
            bundleId = "com.amazon.Lassen",
            id = "B600FDBC-5EE6-4F8A-9C9A-38EED95B05B7",
        },
        {
            assignToWorkspace = "7",
            bundleId = "com.apple.Music",
            id = "42F6BD51-7AE1-40C7-BA3D-B49A8FE3908D",
        },
        {
            assignToWorkspace = "8",
            bundleId = "com.apple.mail",
            id = "1B54CB41-52EF-4976-B43C-272BF6427EA9",
        },
    },
    appTheming = {
        custom = {},
        ghostty = {
            enabled = false,
        },
        kitty = {
            enabled = false,
        },
        neovim = {
            enabled = false,
        },
        terminalColors = "palette",
    },
    appearance = {
        tabRailAppIcons = false,
    },
    borders = {
        color = {
            alpha = 1,
            blue = 0.932346522808075,
            green = 0.8504092693328857,
            red = 0,
        },
        enabled = true,
        glow = {
            enabled = false,
            opacity = 0.6,
            radius = 5,
        },
        gradient = {
            direction = "topLeftToBottomRight",
            enabled = false,
            ["end"] = {
                alpha = 1,
                blue = 0.7,
                green = 1,
                red = 0,
            },
            start = {
                alpha = 1,
                blue = 1,
                green = 0.4,
                red = 0,
            },
        },
        width = 2,
    },
    clipboard = {
        historyEnabled = true,
        ignoredTypes = {
            "org.nspasteboard.ConcealedType",
        },
        maxItemBytes = 8388608,
        maxItems = 200,
        maxTotalBytes = 67108864,
    },
    commandPalette = {
        disabledModes = {},
        openExpanded = false,
        searchedModes = {
            "windows",
            "applications",
            "commands",
            "files",
        },
        unifiedSearch = false,
    },
    dwindle = {
        defaultSplitRatio = 1,
        moveToRootStable = true,
        singleWindowFit = "fill",
        smartSplit = false,
        splitWidthMultiplier = 1,
        useGlobalGaps = true,
    },
    focus = {
        clickFocusWithoutScrolling = false,
        crossesMonitorAtEdge = true,
        edgeNavigationEnabled = true,
        edgeNavigationInterval = 1.5,
        followsMouse = false,
        followsMouseOnlyFullyVisible = false,
        followsWindowToMonitor = true,
        lockModifier = "off",
        moveCrossesMonitorAtEdge = true,
        moveMouseToFocusedWindow = false,
        parkingEdgeMasksEnabled = true,
        raiseOnMouseFocus = false,
    },
    gaps = {
        fullscreenUsesOuterGaps = false,
        outer = {
            bottom = 0,
            left = 0,
            right = 0,
            top = 0,
        },
        size = 0,
    },
    general = {
        animationSpeed = 1,
        animationsEnabled = true,
        defaultLayoutType = "niri",
        hotkeysEnabled = true,
        hyperKeyModifiers = "Control+Option+Command",
        ipcEnabled = true,
        pausePalettePasteDuringSecureInput = false,
        preventSleepEnabled = false,
        restoreReopenedAppWindows = false,
        showSecureInputExplanation = true,
        slideWorkspaceSwitches = false,
        systemHyperTrigger = "Caps Lock",
        updateChecksEnabled = true,
        workspaceAutoBackAndForth = true,
        workspaceSwitchWrapAround = true,
    },
    gestures = {
        dwindleGroupDragAcrossDisplays = "group",
        fingerCount = 3,
        invertDirection = true,
        mouseWheelSensitivity = 1,
        overviewGestureEnabled = false,
        overviewGestureFingerCount = 4,
        scrollEnabled = true,
        scrollModifierKey = "optionShift",
        scrollSensitivity = 5,
        trackpadScrollStyle = "snap",
        windowGestureSensitivity = 1,
        windowMoveEnabled = false,
        windowMoveFingerCount = 4,
        windowMoveSensitivity = 2,
        windowResizeEnabled = false,
        windowResizeFingerCount = 3,
        workspaceSwipeAxis = "vertical",
        workspaceSwipeEdgeBehavior = "cycle",
        workspaceSwipeEnabled = false,
        workspaceSwipeFingerCount = 3,
        workspaceSwipeSensitivity = 1,
    },
    hiddenBar = {
        enabled = false,
        hiddenBundleIDs = {},
        rehideIntervalSeconds = 5,
    },
    hotkeys = {
        {
            binding = "Hyper+S",
            id = "toggleScratchpad.1",
        },
        {
            binding = "Hyper+Shift+S",
            id = "assignFocusedWindowToScratchpad.1",
        },
        {
            binding = "Unassigned",
            id = "toggleScratchpad.2",
        },
        {
            binding = "Unassigned",
            id = "assignFocusedWindowToScratchpad.2",
        },
        {
            binding = "Unassigned",
            id = "toggleScratchpad.3",
        },
        {
            binding = "Unassigned",
            id = "assignFocusedWindowToScratchpad.3",
        },
        {
            binding = "Unassigned",
            id = "toggleScratchpad.4",
        },
        {
            binding = "Unassigned",
            id = "assignFocusedWindowToScratchpad.4",
        },
        {
            binding = "Unassigned",
            id = "toggleScratchpad.5",
        },
        {
            binding = "Unassigned",
            id = "assignFocusedWindowToScratchpad.5",
        },
        {
            binding = "Unassigned",
            id = "toggleScratchpad.6",
        },
        {
            binding = "Unassigned",
            id = "assignFocusedWindowToScratchpad.6",
        },
        {
            binding = "Unassigned",
            id = "toggleScratchpad.7",
        },
        {
            binding = "Unassigned",
            id = "assignFocusedWindowToScratchpad.7",
        },
        {
            binding = "Unassigned",
            id = "toggleScratchpad.8",
        },
        {
            binding = "Unassigned",
            id = "assignFocusedWindowToScratchpad.8",
        },
        {
            binding = "Unassigned",
            id = "toggleScratchpad.9",
        },
        {
            binding = "Unassigned",
            id = "assignFocusedWindowToScratchpad.9",
        },
        {
            binding = "Unassigned",
            id = "toggleScratchpad.10",
        },
        {
            binding = "Unassigned",
            id = "assignFocusedWindowToScratchpad.10",
        },
        {
            binding = "Hyper+1",
            id = "switchWorkspace.0",
        },
        {
            binding = "Hyper+Shift+1",
            id = "moveToWorkspace.0",
        },
        {
            binding = "Hyper+2",
            id = "switchWorkspace.1",
        },
        {
            binding = "Hyper+Shift+2",
            id = "moveToWorkspace.1",
        },
        {
            binding = "Hyper+3",
            id = "switchWorkspace.2",
        },
        {
            binding = "Hyper+Shift+3",
            id = "moveToWorkspace.2",
        },
        {
            binding = "Hyper+4",
            id = "switchWorkspace.3",
        },
        {
            binding = "Hyper+Shift+4",
            id = "moveToWorkspace.3",
        },
        {
            binding = "Hyper+5",
            id = "switchWorkspace.4",
        },
        {
            binding = "Hyper+Shift+5",
            id = "moveToWorkspace.4",
        },
        {
            binding = "Hyper+6",
            id = "switchWorkspace.5",
        },
        {
            binding = "Hyper+Shift+6",
            id = "moveToWorkspace.5",
        },
        {
            binding = "Hyper+7",
            id = "switchWorkspace.6",
        },
        {
            binding = "Hyper+Shift+7",
            id = "moveToWorkspace.6",
        },
        {
            binding = "Hyper+8",
            id = "switchWorkspace.7",
        },
        {
            binding = "Hyper+Shift+8",
            id = "moveToWorkspace.7",
        },
        {
            binding = "Hyper+9",
            id = "switchWorkspace.8",
        },
        {
            binding = "Hyper+Shift+9",
            id = "moveToWorkspace.8",
        },
        {
            binding = "Unassigned",
            id = "switchWorkspaceSlot.1",
        },
        {
            binding = "Unassigned",
            id = "moveToWorkspaceSlot.1",
        },
        {
            binding = "Unassigned",
            id = "switchWorkspaceSlot.2",
        },
        {
            binding = "Unassigned",
            id = "moveToWorkspaceSlot.2",
        },
        {
            binding = "Unassigned",
            id = "switchWorkspaceSlot.3",
        },
        {
            binding = "Unassigned",
            id = "moveToWorkspaceSlot.3",
        },
        {
            binding = "Unassigned",
            id = "switchWorkspaceSlot.4",
        },
        {
            binding = "Unassigned",
            id = "moveToWorkspaceSlot.4",
        },
        {
            binding = "Unassigned",
            id = "switchWorkspaceSlot.5",
        },
        {
            binding = "Unassigned",
            id = "moveToWorkspaceSlot.5",
        },
        {
            binding = "Unassigned",
            id = "switchWorkspaceSlot.6",
        },
        {
            binding = "Unassigned",
            id = "moveToWorkspaceSlot.6",
        },
        {
            binding = "Unassigned",
            id = "switchWorkspaceSlot.7",
        },
        {
            binding = "Unassigned",
            id = "moveToWorkspaceSlot.7",
        },
        {
            binding = "Unassigned",
            id = "switchWorkspaceSlot.8",
        },
        {
            binding = "Unassigned",
            id = "moveToWorkspaceSlot.8",
        },
        {
            binding = "Unassigned",
            id = "switchWorkspaceSlot.9",
        },
        {
            binding = "Unassigned",
            id = "moveToWorkspaceSlot.9",
        },
        {
            binding = "Hyper+Tab",
            id = "workspaceBackAndForth",
        },
        {
            binding = "Hyper+N",
            id = "switchWorkspace.next",
        },
        {
            binding = "Hyper+P",
            id = "switchWorkspace.previous",
        },
        {
            binding = "Hyper+H",
            id = "focus.left",
        },
        {
            binding = "Hyper+J",
            id = "focus.down",
        },
        {
            binding = "Hyper+K",
            id = "focus.up",
        },
        {
            binding = "Hyper+L",
            id = "focus.right",
        },
        {
            binding = "Unassigned",
            id = "focusPrevious",
        },
        {
            binding = "Unassigned",
            id = "focusDownOrLeft",
        },
        {
            binding = "Unassigned",
            id = "focusUpOrRight",
        },
        {
            binding = "Unassigned",
            id = "focusWindowTop",
        },
        {
            binding = "Unassigned",
            id = "focusWindowBottom",
        },
        {
            binding = "Unassigned",
            id = "focusWindowDownOrTop",
        },
        {
            binding = "Unassigned",
            id = "focusWindowUpOrBottom",
        },
        {
            binding = "Unassigned",
            id = "focusWindowOrWorkspaceDown",
        },
        {
            binding = "Unassigned",
            id = "focusWindowOrWorkspaceUp",
        },
        {
            binding = "Hyper+C",
            id = "centerColumn",
        },
        {
            binding = "Unassigned",
            id = "centerVisibleColumns",
        },
        {
            binding = "Hyper+Shift+P",
            id = "moveWindowToWorkspaceUp",
        },
        {
            binding = "Hyper+Shift+N",
            id = "moveWindowToWorkspaceDown",
        },
        {
            binding = "Unassigned",
            id = "moveColumnToWorkspaceUp",
        },
        {
            binding = "Unassigned",
            id = "moveColumnToWorkspaceDown",
        },
        {
            binding = "Unassigned",
            id = "moveColumnToWorkspace.0",
        },
        {
            binding = "Unassigned",
            id = "moveColumnToWorkspace.1",
        },
        {
            binding = "Unassigned",
            id = "moveColumnToWorkspace.2",
        },
        {
            binding = "Unassigned",
            id = "moveColumnToWorkspace.3",
        },
        {
            binding = "Unassigned",
            id = "moveColumnToWorkspace.4",
        },
        {
            binding = "Unassigned",
            id = "moveColumnToWorkspace.5",
        },
        {
            binding = "Unassigned",
            id = "moveColumnToWorkspace.6",
        },
        {
            binding = "Unassigned",
            id = "moveColumnToWorkspace.7",
        },
        {
            binding = "Unassigned",
            id = "moveColumnToWorkspace.8",
        },
        {
            binding = "Hyper+Shift+Left Arrow",
            id = "move.left",
        },
        {
            binding = "Hyper+Shift+Down Arrow",
            id = "move.down",
        },
        {
            binding = "Hyper+Shift+Up Arrow",
            id = "move.up",
        },
        {
            binding = "Hyper+Shift+Right Arrow",
            id = "move.right",
        },
        {
            binding = "Unassigned",
            id = "moveWindowDown",
        },
        {
            binding = "Unassigned",
            id = "moveWindowUp",
        },
        {
            binding = "Unassigned",
            id = "moveWindowDownOrToWorkspaceDown",
        },
        {
            binding = "Unassigned",
            id = "moveWindowUpOrToWorkspaceUp",
        },
        {
            binding = "Hyper+Comma",
            id = "consumeWindowIntoColumn",
        },
        {
            binding = "Hyper+Period",
            id = "expelWindowFromColumn",
        },
        {
            binding = "Hyper+M",
            id = "focusMonitorNext",
        },
        {
            binding = "Unassigned",
            id = "focusMonitorPrevious",
        },
        {
            binding = "Unassigned",
            id = "focusMonitorLast",
        },
        {
            binding = "Hyper+Left Bracket",
            id = "moveWorkspaceToMonitor.left",
        },
        {
            binding = "Hyper+Right Bracket",
            id = "moveWorkspaceToMonitor.right",
        },
        {
            binding = "Unassigned",
            id = "moveWorkspaceToMonitor.up",
        },
        {
            binding = "Unassigned",
            id = "moveWorkspaceToMonitor.down",
        },
        {
            binding = "Unassigned",
            id = "moveWindowToMonitor.left",
        },
        {
            binding = "Unassigned",
            id = "moveWindowToMonitor.right",
        },
        {
            binding = "Unassigned",
            id = "moveWindowToMonitor.up",
        },
        {
            binding = "Unassigned",
            id = "moveWindowToMonitor.down",
        },
        {
            binding = "Hyper+F",
            id = "toggleFullscreen",
        },
        {
            binding = "Unassigned",
            id = "toggleNativeFullscreen",
        },
        {
            binding = "Hyper+Shift+H",
            id = "moveColumn.left",
        },
        {
            binding = "Hyper+Shift+L",
            id = "moveColumn.right",
        },
        {
            binding = "Hyper+Shift+K",
            id = "moveColumn.up",
        },
        {
            binding = "Hyper+Shift+J",
            id = "moveColumn.down",
        },
        {
            binding = "Unassigned",
            id = "moveColumnToFirst",
        },
        {
            binding = "Unassigned",
            id = "moveColumnToLast",
        },
        {
            binding = "Hyper+T",
            id = "toggleColumnTabbed",
        },
        {
            binding = "Unassigned",
            id = "focusColumnFirst",
        },
        {
            binding = "Unassigned",
            id = "focusColumnLast",
        },
        {
            binding = "Unassigned",
            id = "focusColumn.0",
        },
        {
            binding = "Unassigned",
            id = "focusColumn.1",
        },
        {
            binding = "Unassigned",
            id = "focusColumn.2",
        },
        {
            binding = "Unassigned",
            id = "focusColumn.3",
        },
        {
            binding = "Unassigned",
            id = "focusColumn.4",
        },
        {
            binding = "Unassigned",
            id = "focusColumn.5",
        },
        {
            binding = "Unassigned",
            id = "focusColumn.6",
        },
        {
            binding = "Unassigned",
            id = "focusColumn.7",
        },
        {
            binding = "Unassigned",
            id = "focusColumn.8",
        },
        {
            binding = "Unassigned",
            id = "focusWindowInColumn.1",
        },
        {
            binding = "Unassigned",
            id = "focusWindowInColumn.2",
        },
        {
            binding = "Unassigned",
            id = "focusWindowInColumn.3",
        },
        {
            binding = "Unassigned",
            id = "focusWindowInColumn.4",
        },
        {
            binding = "Unassigned",
            id = "focusWindowInColumn.5",
        },
        {
            binding = "Unassigned",
            id = "focusWindowInColumn.6",
        },
        {
            binding = "Unassigned",
            id = "focusWindowInColumn.7",
        },
        {
            binding = "Unassigned",
            id = "focusWindowInColumn.8",
        },
        {
            binding = "Unassigned",
            id = "focusWindowInColumn.9",
        },
        {
            binding = "Unassigned",
            id = "moveColumnToIndex.1",
        },
        {
            binding = "Unassigned",
            id = "moveColumnToIndex.2",
        },
        {
            binding = "Unassigned",
            id = "moveColumnToIndex.3",
        },
        {
            binding = "Unassigned",
            id = "moveColumnToIndex.4",
        },
        {
            binding = "Unassigned",
            id = "moveColumnToIndex.5",
        },
        {
            binding = "Unassigned",
            id = "moveColumnToIndex.6",
        },
        {
            binding = "Unassigned",
            id = "moveColumnToIndex.7",
        },
        {
            binding = "Unassigned",
            id = "moveColumnToIndex.8",
        },
        {
            binding = "Unassigned",
            id = "moveColumnToIndex.9",
        },
        {
            binding = "Hyper+R",
            id = "cycleSizeForward",
        },
        {
            binding = "Hyper+Shift+R",
            id = "cycleSizeBackward",
        },
        {
            binding = "Unassigned",
            id = "cycleWindowPrimarySpanForward",
        },
        {
            binding = "Unassigned",
            id = "cycleWindowPrimarySpanBackward",
        },
        {
            binding = "Unassigned",
            id = "cycleWindowSecondarySpanForward",
        },
        {
            binding = "Unassigned",
            id = "cycleWindowSecondarySpanBackward",
        },
        {
            binding = "Hyper+Shift+F",
            id = "toggleContainerFullPrimarySpan",
        },
        {
            binding = "Unassigned",
            id = "expandContainerToAvailablePrimarySpan",
        },
        {
            binding = "Unassigned",
            id = "resetWindowSecondarySpan",
        },
        {
            binding = "Unassigned",
            id = "resizeContainerPrimarySpan.shrink",
        },
        {
            binding = "Unassigned",
            id = "resizeContainerPrimarySpan.grow",
        },
        {
            binding = "Unassigned",
            id = "resizeWindowPrimarySpan.shrink",
        },
        {
            binding = "Unassigned",
            id = "resizeWindowPrimarySpan.grow",
        },
        {
            binding = "Unassigned",
            id = "resizeWindowSecondarySpan.shrink",
        },
        {
            binding = "Unassigned",
            id = "resizeWindowSecondarySpan.grow",
        },
        {
            binding = "Hyper+B",
            id = "balanceSizes",
        },
        {
            binding = "Hyper+Shift+B",
            id = "moveToRoot",
        },
        {
            binding = "Hyper+E",
            id = "toggleSplit",
        },
        {
            binding = "Hyper+Shift+E",
            id = "swapSplit",
        },
        {
            binding = "Unassigned",
            id = "setVisibleContainers.0",
        },
        {
            binding = "Unassigned",
            id = "setVisibleContainers.1",
        },
        {
            binding = "Unassigned",
            id = "setVisibleContainers.2",
        },
        {
            binding = "Unassigned",
            id = "setVisibleContainers.3",
        },
        {
            binding = "Unassigned",
            id = "setVisibleContainers.4",
        },
        {
            binding = "Unassigned",
            id = "setVisibleContainers.5",
        },
        {
            binding = "Unassigned",
            id = "resizeGrow.horizontal",
        },
        {
            binding = "Unassigned",
            id = "resizeGrow.vertical",
        },
        {
            binding = "Unassigned",
            id = "resizeShrink.horizontal",
        },
        {
            binding = "Unassigned",
            id = "resizeShrink.vertical",
        },
        {
            binding = "Hyper+Equal",
            id = "resizeFocusedWindow.grow",
        },
        {
            binding = "Hyper+Minus",
            id = "resizeFocusedWindow.shrink",
        },
        {
            binding = "Unassigned",
            id = "resizeInDirection.left",
        },
        {
            binding = "Unassigned",
            id = "resizeInDirection.right",
        },
        {
            binding = "Unassigned",
            id = "resizeInDirection.up",
        },
        {
            binding = "Unassigned",
            id = "resizeInDirection.down",
        },
        {
            binding = "Hyper+Left Arrow",
            id = "preselect.left",
        },
        {
            binding = "Hyper+Right Arrow",
            id = "preselect.right",
        },
        {
            binding = "Hyper+Up Arrow",
            id = "preselect.up",
        },
        {
            binding = "Hyper+Down Arrow",
            id = "preselect.down",
        },
        {
            binding = "Hyper+Escape",
            id = "preselectClear",
        },
        {
            binding = "Unassigned",
            id = "volumeUp",
        },
        {
            binding = "Unassigned",
            id = "volumeDown",
        },
        {
            binding = "Unassigned",
            id = "volumeMute",
        },
        {
            binding = "Unassigned",
            id = "mediaPlayPause",
        },
        {
            binding = "Unassigned",
            id = "mediaNext",
        },
        {
            binding = "Unassigned",
            id = "mediaPrevious",
        },
        {
            binding = "Unassigned",
            id = "toggleShortcutPause",
        },
        {
            binding = "Unassigned",
            id = "beginPrefix",
        },
        {
            binding = "Unassigned",
            id = "toggleWindowMode",
        },
        {
            binding = "Unassigned",
            id = "exitKeyboardMode",
        },
        {
            binding = "Unassigned",
            id = "openShellApp.example",
        },
        {
            binding = "Unassigned",
            id = "newShellAppWindow.example",
        },
        {
            binding = "Option+Command+Z",
            id = "undo",
        },
        {
            binding = "Option+Shift+Command+Z",
            id = "redo",
        },
        {
            binding = "Default",
            id = "palette.mode.windows",
        },
        {
            binding = "Default",
            id = "palette.mode.menu",
        },
        {
            binding = "Default",
            id = "palette.mode.clipboard",
        },
        {
            binding = "Default",
            id = "palette.mode.commands",
        },
        {
            binding = "Default",
            id = "palette.mode.applications",
        },
        {
            binding = "Default",
            id = "palette.mode.files",
        },
        {
            binding = "Default",
            id = "palette.topHit.1",
        },
        {
            binding = "Default",
            id = "palette.topHit.2",
        },
        {
            binding = "Default",
            id = "palette.topHit.3",
        },
        {
            binding = "Default",
            id = "palette.nextGroup",
        },
        {
            binding = "Default",
            id = "palette.previousGroup",
        },
        {
            binding = "Default",
            id = "palette.nextResult",
        },
        {
            binding = "Default",
            id = "palette.previousResult",
        },
        {
            binding = "Default",
            id = "palette.togglePreview",
        },
        {
            binding = "Default",
            id = "palette.quickLook",
        },
        {
            binding = "Default",
            id = "palette.reveal",
        },
        {
            binding = "Default",
            id = "palette.alternate",
        },
        {
            binding = "Default",
            id = "palette.setMark",
        },
        {
            binding = "Default",
            id = "palette.removeMark",
        },
        {
            binding = "Default",
            id = "overview.nextDisplay",
        },
        {
            binding = "Default",
            id = "overview.previousDisplay",
        },
        {
            binding = "Default",
            id = "overview.nextSelection",
        },
        {
            binding = "Default",
            id = "overview.previousSelection",
        },
        {
            binding = "Default",
            id = "overview.closeSelection",
        },
        {
            binding = "Hyper+Space",
            id = "openCommandPalette",
        },
        {
            binding = "Unassigned",
            id = "openCommandPalette.windows",
        },
        {
            binding = "Unassigned",
            id = "openCommandPalette.menu",
        },
        {
            binding = "Unassigned",
            id = "openCommandPalette.clipboard",
        },
        {
            binding = "Unassigned",
            id = "openCommandPalette.commands",
        },
        {
            binding = "Unassigned",
            id = "openCommandPalette.applications",
        },
        {
            binding = "Unassigned",
            id = "openCommandPalette.files",
        },
        {
            binding = "Unassigned",
            id = "raiseAllFloatingWindows",
        },
        {
            binding = "Hyper+Shift+V",
            id = "toggleFloatingFocus",
        },
        {
            binding = "Unassigned",
            id = "rescueOffscreenWindows",
        },
        {
            binding = "Hyper+V",
            id = "toggleFocusedWindowFloating",
        },
        {
            binding = "Unassigned",
            id = "closeFocusedWindow",
        },
        {
            binding = "Unassigned",
            id = "openMenuAnywhere",
        },
        {
            binding = "Unassigned",
            id = "openSettings",
        },
        {
            binding = "Unassigned",
            id = "setWindowMark",
        },
        {
            binding = "Unassigned",
            id = "removeWindowMark",
        },
        {
            binding = "Hyper+W",
            id = "toggleWorkspaceBarVisibility",
        },
        {
            binding = "Unassigned",
            id = "toggleHiddenBarPanel",
        },
        {
            binding = "Hyper+Return",
            id = "toggleQuakeTerminal",
        },
        {
            binding = "Hyper+Shift+Space",
            id = "toggleWorkspaceLayout",
        },
        {
            binding = "Hyper+O",
            id = "toggleOverview",
        },
        {
            binding = "Unassigned",
            id = "toggleSystemStats",
        },
    },
    island = {
        enabled = false,
    },
    keyboardModes = {},
    launcher = {
        appFolders = {},
        cliFolders = {},
        entries = {},
        shell = "system",
        shellExecutable = "",
        terminal = "terminal",
    },
    monitorBarOverrides = {},
    monitorDwindleOverrides = {},
    monitorGapOverrides = {},
    monitorNiriOverrides = {},
    monitorOrientationOverrides = {},
    monitors = {
        ranking = {
            {
                name = "DELL S2722DC",
            },
            {
                name = "Built-in Retina Display",
            },
        },
    },
    mouseWarp = {
        constrainToArrangement = false,
        crossingAlignment = "proportional",
        enabled = true,
        margin = 1,
    },
    niri = {
        allowOverscroll = false,
        alwaysCenterSingleColumn = false,
        centerFocusedColumn = "onOverflow",
        containerPrimarySpanPresets = {
            0.3333333333333333,
            0.5,
            0.6666666666666666,
        },
        defaultContainerPrimarySpan = 0.5,
        edgeGaps = true,
        edgePeekPercent = 0,
        fitToVisibleContainerCount = false,
        infiniteLoop = false,
        keepExistingWindowWidth = false,
        keepSizeOnUnstack = false,
        keepSizesOnDisplayMove = false,
        keepSizesOnSettingsChange = false,
        keepStripEndsOnScreen = false,
        moveWindowStacksIntoColumn = true,
        overscrollVisibleStripPercent = 5,
        resizeStepPercent = 5,
        shrinkToFit = false,
        singleWindowFit = "fill",
        visibleContainerCount = 2,
    },
    overview = {
        backdrop = {
            alpha = 0,
            blue = 0.08,
            green = 0.05,
            red = 0.05,
        },
        enabled = true,
        invertScrollDirection = false,
        matchFocusBorder = true,
        mouseScrollSpeed = 1,
        windowBorders = {
            hovered = {
                alpha = 1,
                blue = 1,
                green = 0.6,
                red = 0.4,
            },
            normal = {
                alpha = 0.5,
                blue = 0.35,
                green = 0.3,
                red = 0.3,
            },
            selected = {
                alpha = 1,
                blue = 0.4,
                green = 0.8,
                red = 0.3,
            },
        },
        zoom = 1.05,
    },
    quakeTerminal = {
        animationDuration = 0.2,
        autoHide = true,
        backgroundBlurRadius = 0,
        backgroundEffect = "standardBlur",
        enabled = true,
        heightPercent = 50,
        monitorMode = "focusedWindow",
        opacity = 1,
        position = "top",
        provider = "ghostty",
        widthPercent = 80,
    },
    routing = {
        arrangements = {
            {
                id = "FD6F0B66-4B57-48D7-BBB7-4C50DC08EA97",
                monitors = {
                    {
                        gridColumn = 1,
                        gridRow = 0,
                        monitorDisplayUUID = "A3F606BB-EFC7-44C6-B3E2-8D9AFAEC12A8",
                        monitorName = "DELL S2722DC",
                    },
                    {
                        gridColumn = 0,
                        gridRow = 0,
                        monitorDisplayUUID = "37D8832A-2D66-02CA-B9F7-8F30A301B230",
                        monitorName = "Built-in Retina Display",
                    },
                },
            },
        },
        mode = "custom",
    },
    scratchpads = {
        labels = {},
    },
    shellPermissions = {
        programs = {},
        services = {
            lyrics = true,
            weather = true,
        },
        widgets = {},
    },
    statusBar = {
        enabled = true,
        showAppNames = false,
        showIcon = true,
        showLayout = false,
        showWorkspaceName = true,
        useWorkspaceId = false,
    },
    statusMenu = {
        hiddenControls = {},
        hiddenMenuItems = {},
        showControlHelp = true,
        showControls = true,
        showMenuItems = true,
    },
    windowSwitcher = {
        commandTab = "activeWorkspace",
        enabled = false,
        optionTab = "allWorkspaces",
        order = "omniLayout",
        scope = "allWorkspaces",
        showFooter = true,
    },
    workspaceBar = {
        autoHide = false,
        autoHideHideDelayMilliseconds = 0,
        autoHideRevealDelayMilliseconds = 0,
        backgroundOpacity = 0.1,
        deduplicateAppIcons = false,
        edgeReveal = true,
        enabled = true,
        excludedBundleIDs = {},
        fullWidth = false,
        fullWidthIgnoresDock = false,
        fullWidthNotchMode = "rightOfNotch",
        height = 24,
        hideEmptyWorkspaces = false,
        hideInNativeFullscreen = true,
        hoverPreviewsEnabled = true,
        iconOverrides = {},
        notchActiveZoneWidth = 180,
        notchMode = "moveBelowMenuBar",
        notificationBadgeRefreshIntervalSeconds = 5,
        notificationBadges = "off",
        position = "belowMenuBar",
        reserveLayoutSpace = true,
        revealHoldMilliseconds = 200,
        revealModifier = "off",
        showAccentHighlights = true,
        showFloatingWindows = false,
        showItemBackgrounds = true,
        showLabels = true,
        solidBlackBackground = false,
        systemStatsButton = false,
        transparentBackground = false,
        windowLevel = "popup",
        xOffset = 0,
        yOffset = 0,
    },
    workspaces = {
        {
            id = "AD36F001-C57E-41A5-AC1D-DF5249D007F0",
            layoutType = "niri",
            monitorAssignment = {
                type = "main",
            },
            name = "1",
        },
        {
            id = "454CECD4-5E9D-4ED1-95D7-979D48817F5F",
            layoutType = "niri",
            monitorAssignment = {
                type = "main",
            },
            name = "2",
        },
        {
            id = "BEB842B5-E894-4791-9FD1-397C3CDD3538",
            layoutType = "niri",
            monitorAssignment = {
                type = "main",
            },
            name = "3",
        },
        {
            id = "248AA883-2261-4D45-943C-79C0E46A232B",
            layoutType = "niri",
            monitorAssignment = {
                type = "main",
            },
            name = "4",
        },
        {
            id = "8B8C45D6-CE9E-41D9-BD50-BE4989D5E3DE",
            layoutType = "niri",
            monitorAssignment = {
                type = "main",
            },
            name = "5",
        },
        {
            id = "5953F2BF-A378-4266-91B2-287174C4FA4D",
            layoutType = "niri",
            monitorAssignment = {
                type = "main",
            },
            name = "6",
        },
        {
            displayName = "7 Media",
            id = "A7D5E104-6985-4516-8ED5-07F144F2A33D",
            layoutType = "niri",
            monitorAssignment = {
                type = "secondary",
            },
            name = "7",
        },
        {
            displayName = "8 Chat",
            id = "0E18F6B0-345A-4078-8B21-33641F07A861",
            layoutType = "niri",
            monitorAssignment = {
                type = "secondary",
            },
            name = "8",
        },
        {
            displayName = "9 Tasks",
            id = "8D4D711C-2B2F-4FEC-86BF-FA952037738A",
            layoutType = "niri",
            monitorAssignment = {
                type = "secondary",
            },
            name = "9",
        },
    },
}
return settings
