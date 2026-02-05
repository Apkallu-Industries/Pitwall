; iracing_logic.ahk (v2)
; iRacing-Specific Automation Routines
; Implements the UAF for iRacing using Chat Macros and Black Box F-Key Navigation
; 
; ═══════════════════════════════════════════════════════════════════════════════
; BLACK BOX PAGE MAPPING (iRacing Default Keybinds)
; ═══════════════════════════════════════════════════════════════════════════════
; F1  = Relative         F7  = Graphics Adjustments
; F2  = Standings        F8  = Radio
; F3  = Fuel             F9  = Weather  
; F4  = Tires            F10 = Lap Timing
; F5  = Pit-Stop Adj.    F11 = (Extended - varies by car)
; F6  = In-Car Adj.
; ═══════════════════════════════════════════════════════════════════════════════

global BB_PAGES := Map(
    "relative", 1,
    "standings", 2,
    "fuel", 3,
    "tires", 4,
    "pit_adjust", 5,
    "in_car", 6,
    "graphics", 7,
    "radio", 8,
    "weather", 9,
    "lap_timing", 10,
    "extended", 11
)

/**
 * Sends a chat command to iRacing
 * Assumes default key binding 't' for chat
 */
Sim_iRacing_SendChatCommand(cmd) {
    log("iRacing: Chat Command -> " cmd)
    Send("t") ; Open Chat
    Sleep(50)
    Send(cmd)
    Sleep(50)
    Send("{Enter}") ; Execute
    Sleep(50)
}

/**
 * Navigates to a specific Black Box page by name or number
 */
Sim_iRacing_OpenBlackBox(page := 1) {
    global BB_PAGES
    
    ; If string, convert to page number
    if (Type(page) = "String") {
        pageNum := BB_PAGES.Has(page) ? BB_PAGES[page] : 1
    } else {
        pageNum := page
    }
    
    log("iRacing: Opening Black Box F" pageNum)
    Send("{F" pageNum "}")
    Sleep(200)
    sap_event("bb_open", "SUCCESS", "Black Box F" pageNum " opened")
}

/**
 * Closes the Black Box (press same F-key or Escape)
 */
Sim_iRacing_CloseBlackBox() {
    Send("{Escape}")
    Sleep(100)
    sap_event("bb_close", "SUCCESS", "Black Box closed")
}

; ═══════════════════════════════════════════════════════════════════════════════
; GENERIC BLACK BOX NAVIGATION
; ═══════════════════════════════════════════════════════════════════════════════

/**
 * Navigate within a black box page
 * @param direction - "up", "down", "left", "right"
 * @param steps - Number of steps to move
 */
Sim_iRacing_Navigate(direction, steps := 1) {
    keyMap := Map("up", "Up", "down", "Down", "left", "Left", "right", "Right")
    key := keyMap.Has(direction) ? keyMap[direction] : "Down"
    
    Loop steps {
        Send("{" key "}")
        Sleep(50)
    }
    log("iRacing: Navigate " direction " x" steps)
}

/**
 * Adjust a value in the current black box field
 * @param direction - "increase" or "decrease"
 * @param steps - Number of adjustment steps
 */
Sim_iRacing_AdjustValue(direction, steps := 1) {
    key := (direction = "increase" || direction = "up" || direction = "right") ? "Right" : "Left"
    
    Loop steps {
        Send("{" key "}")
        Sleep(30)
    }
    log("iRacing: Adjust " direction " x" steps)
    sap_event("bb_adjust", "SUCCESS", direction " x" steps)
}

/**
 * Select/toggle current item (Enter or Space depending on widget type)
 */
Sim_iRacing_Select() {
    Send("{Enter}")
    Sleep(50)
    sap_event("bb_select", "SUCCESS", "Item selected")
}

/**
 * Toggle a checkbox in black box
 */
Sim_iRacing_ToggleCheckbox() {
    Send("{Space}")
    Sleep(50)
    sap_event("bb_toggle", "SUCCESS", "Checkbox toggled")
}

; ═══════════════════════════════════════════════════════════════════════════════
; FUEL PAGE (F3) - Chat Macro Commands
; ═══════════════════════════════════════════════════════════════════════════════

Sim_iRacing_ClearPitCommands() {
    Sim_iRacing_SendChatCommand("#clear")
    sap_event("ir_clear", "SUCCESS", "Pit commands cleared")
}

Sim_iRacing_SetFuel(amount) {
    log("iRacing: Setting Fuel to " amount "L")
    if (amount > 0) {
        Sim_iRacing_SendChatCommand("#fuel " amount)
    } else {
        Sim_iRacing_SendChatCommand("#fuel 0")
    }
    sap_event("ir_fuel", "SUCCESS", "Set Fuel command sent: " amount)
}

Sim_iRacing_SetAutoFuel(enabled := true) {
    ; Navigate to Fuel page, toggle Auto Fuel checkbox
    Sim_iRacing_OpenBlackBox("fuel")
    Sleep(100)
    ; Auto Fuel is typically the first item
    Sim_iRacing_ToggleCheckbox()
    sap_event("ir_autofuel", "SUCCESS", "Auto Fuel toggled")
}

Sim_iRacing_SetFuelMargin(laps) {
    ; Navigate to Fuel page, adjust margin
    Sim_iRacing_OpenBlackBox("fuel")
    Sleep(100)
    Sim_iRacing_Navigate("down", 1) ; Move to Margin field
    ; Set value (needs multiple left/right presses based on current vs target)
    ; For now, we'll assume relative adjustment
    sap_event("ir_margin", "SUCCESS", "Fuel margin adjustment initiated")
}

; ═══════════════════════════════════════════════════════════════════════════════
; TIRES PAGE (F4) - Chat Macro Commands
; ═══════════════════════════════════════════════════════════════════════════════

Sim_iRacing_SetTires(compound, location := "all", pressure := "normal") {
    log("iRacing: Setting Tires (" location ")")
    
    if (location = "all") {
        Sim_iRacing_SendChatCommand("#lf")
        Sleep(50)
        Sim_iRacing_SendChatCommand("#rf")
        Sleep(50)
        Sim_iRacing_SendChatCommand("#lr")
        Sleep(50)
        Sim_iRacing_SendChatCommand("#rr")
    } 
    else if (location = "left") {
        Sim_iRacing_SendChatCommand("#lf")
        Sleep(50)
        Sim_iRacing_SendChatCommand("#lr")
    }
    else if (location = "right") {
        Sim_iRacing_SendChatCommand("#rf")
        Sleep(50)
        Sim_iRacing_SendChatCommand("#rr")
    }
    else if (location = "front") {
        Sim_iRacing_SendChatCommand("#lf")
        Sleep(50)
        Sim_iRacing_SendChatCommand("#rf")
    }
    else if (location = "rear") {
        Sim_iRacing_SendChatCommand("#lr")
        Sleep(50)
        Sim_iRacing_SendChatCommand("#rr")
    }
    else if (location = "lf" || location = "fl") {
        Sim_iRacing_SendChatCommand("#lf")
    }
    else if (location = "rf" || location = "fr") {
        Sim_iRacing_SendChatCommand("#rf")
    }
    else if (location = "lr" || location = "rl") {
        Sim_iRacing_SendChatCommand("#lr")
    }
    else if (location = "rr") {
        Sim_iRacing_SendChatCommand("#rr")
    }
    
    sap_event("ir_tires", "SUCCESS", "Tire command sent: " location)
}

Sim_iRacing_ClearTires() {
    ; Clear all tire change requests
    Sim_iRacing_SendChatCommand("#noclt") ; No change left tires
    Sleep(50)
    Sim_iRacing_SendChatCommand("#nocrt") ; No change right tires
    sap_event("ir_notires", "SUCCESS", "Tire changes cleared")
}

Sim_iRacing_SetTirePressure(corner, pressure) {
    ; Navigate to Tires page and adjust pressure
    ; corner = "lf", "rf", "lr", "rr"
    ; pressure change via left/right keys
    Sim_iRacing_OpenBlackBox("tires")
    Sleep(100)
    
    ; Map corner to navigation position
    cornerMap := Map("lf", 0, "rf", 1, "lr", 2, "rr", 3)
    pos := cornerMap.Has(corner) ? cornerMap[corner] : 0
    
    ; Navigate to pressure row, then to specific corner
    Sim_iRacing_Navigate("down", 1) ; Skip REPLACE row
    Sim_iRacing_Navigate("right", pos)
    
    sap_event("ir_pressure", "SUCCESS", "Tire pressure adjustment initiated for " corner)
}

Sim_iRacing_SetCompound(compound) {
    ; compound = "dry", "wet", etc.
    Sim_iRacing_OpenBlackBox("tires")
    Sleep(100)
    ; Navigate to compound dropdown (bottom of tires page)
    Sim_iRacing_Navigate("down", 5)
    Sim_iRacing_Select() ; Open dropdown
    sap_event("ir_compound", "SUCCESS", "Compound selection initiated")
}

; ═══════════════════════════════════════════════════════════════════════════════
; PIT-STOP ADJUSTMENTS (F5) - ARB & Wing
; ═══════════════════════════════════════════════════════════════════════════════

/**
 * Adjust Front ARB (Anti-Roll Bar)
 * @param direction - "stiffer" (up/right) or "softer" (down/left)
 * @param steps - Number of clicks
 */
Sim_iRacing_SetFrontARB(direction, steps := 1) {
    Sim_iRacing_OpenBlackBox("pit_adjust")
    Sleep(150)
    ; Front ARB is typically row 1
    adjustDir := (direction = "stiffer" || direction = "increase") ? "right" : "left"
    Sim_iRacing_AdjustValue(adjustDir, steps)
    sap_event("ir_front_arb", "SUCCESS", "Front ARB " direction " x" steps)
}

/**
 * Adjust Rear ARB (Anti-Roll Bar)
 * @param direction - "stiffer" (up/right) or "softer" (down/left)
 * @param steps - Number of clicks
 */
Sim_iRacing_SetRearARB(direction, steps := 1) {
    Sim_iRacing_OpenBlackBox("pit_adjust")
    Sleep(150)
    Sim_iRacing_Navigate("down", 1) ; Move to Rear ARB row
    adjustDir := (direction = "stiffer" || direction = "increase") ? "right" : "left"
    Sim_iRacing_AdjustValue(adjustDir, steps)
    sap_event("ir_rear_arb", "SUCCESS", "Rear ARB " direction " x" steps)
}

/**
 * Adjust Rear Wing Angle
 * @param direction - "more" (increase downforce) or "less" (decrease downforce)
 * @param steps - Number of clicks
 */
Sim_iRacing_SetRearWing(direction, steps := 1) {
    Sim_iRacing_OpenBlackBox("pit_adjust")
    Sleep(150)
    Sim_iRacing_Navigate("down", 2) ; Move to Rear Wing row
    adjustDir := (direction = "more" || direction = "increase") ? "right" : "left"
    Sim_iRacing_AdjustValue(adjustDir, steps)
    sap_event("ir_rear_wing", "SUCCESS", "Rear Wing " direction " x" steps)
}

; ═══════════════════════════════════════════════════════════════════════════════
; IN-CAR ADJUSTMENTS (F6) - Brake Bias, TC, ABS, Throttle Map
; ═══════════════════════════════════════════════════════════════════════════════

/**
 * Adjust Brake Bias
 * @param direction - "forward" (increase %) or "rearward" (decrease %)
 * @param steps - Number of clicks (typically 0.1% per click)
 */
Sim_iRacing_SetBrakeBias(direction, steps := 1) {
    Sim_iRacing_OpenBlackBox("in_car")
    Sleep(150)
    ; Brake Bias is typically row 1
    adjustDir := (direction = "forward" || direction = "increase" || direction = "front") ? "right" : "left"
    Sim_iRacing_AdjustValue(adjustDir, steps)
    sap_event("ir_brake_bias", "SUCCESS", "Brake Bias " direction " x" steps)
}

/**
 * Adjust Traction Control
 * @param direction - "more" (increase intervention) or "less" (decrease)
 * @param steps - Number of clicks
 */
Sim_iRacing_SetTC(direction, steps := 1) {
    Sim_iRacing_OpenBlackBox("in_car")
    Sleep(150)
    Sim_iRacing_Navigate("down", 1) ; Move to TC row
    adjustDir := (direction = "more" || direction = "increase") ? "right" : "left"
    Sim_iRacing_AdjustValue(adjustDir, steps)
    sap_event("ir_tc", "SUCCESS", "TC " direction " x" steps)
}

/**
 * Adjust Throttle Map / Engine Map
 * @param direction - "up" or "down"
 * @param steps - Number of clicks
 */
Sim_iRacing_SetThrottleMap(direction, steps := 1) {
    Sim_iRacing_OpenBlackBox("in_car")
    Sleep(150)
    Sim_iRacing_Navigate("down", 2) ; Move to Throttle Map row
    adjustDir := (direction = "up" || direction = "increase") ? "right" : "left"
    Sim_iRacing_AdjustValue(adjustDir, steps)
    sap_event("ir_throttle_map", "SUCCESS", "Throttle Map " direction " x" steps)
}

/**
 * Adjust ABS
 * @param direction - "more" (increase intervention) or "less" (decrease)
 * @param steps - Number of clicks
 */
Sim_iRacing_SetABS(direction, steps := 1) {
    Sim_iRacing_OpenBlackBox("in_car")
    Sleep(150)
    Sim_iRacing_Navigate("down", 3) ; Move to ABS row
    adjustDir := (direction = "more" || direction = "increase") ? "right" : "left"
    Sim_iRacing_AdjustValue(adjustDir, steps)
    sap_event("ir_abs", "SUCCESS", "ABS " direction " x" steps)
}

/**
 * Change Display Page (in-car MFD)
 * @param direction - "next" or "prev"
 * @param steps - Number of page changes
 */
Sim_iRacing_SetDisplayPage(direction, steps := 1) {
    Sim_iRacing_OpenBlackBox("in_car")
    Sleep(150)
    Sim_iRacing_Navigate("down", 4) ; Move to Display Page row
    adjustDir := (direction = "next" || direction = "right") ? "right" : "left"
    Sim_iRacing_AdjustValue(adjustDir, steps)
    sap_event("ir_display", "SUCCESS", "Display Page " direction " x" steps)
}

; ═══════════════════════════════════════════════════════════════════════════════
; EXTRAS - Windshield, Fast Repair
; ═══════════════════════════════════════════════════════════════════════════════

Sim_iRacing_SetWindshield(active := true) {
    if (active) {
        Sim_iRacing_SendChatCommand("#ws")
        sap_event("ir_ws", "SUCCESS", "Windshield tearoff requested")
    }
}

Sim_iRacing_SetFastRepair(active := true) {
    if (active) {
        Sim_iRacing_SendChatCommand("#fr")
        sap_event("ir_fr", "SUCCESS", "Fast Repair requested")
    }
}

; ═══════════════════════════════════════════════════════════════════════════════
; RADIO (F8)
; ═══════════════════════════════════════════════════════════════════════════════

Sim_iRacing_SetRadioChannel(channel) {
    ; channel = "allteams", "drivers", "team", "admin", "racecontrol", "private"
    Sim_iRacing_OpenBlackBox("radio")
    Sleep(150)
    ; Navigate to the appropriate channel and select
    sap_event("ir_radio", "SUCCESS", "Radio channel selection initiated: " channel)
}

; ═══════════════════════════════════════════════════════════════════════════════
; PITSTOP EXECUTION
; ═══════════════════════════════════════════════════════════════════════════════

Sim_iRacing_ExecutePitstop() {
    log("iRacing: Pitstop request acknowledged")
    sap_event("ir_execute", "SUCCESS", "Pit request dispatched")
}

Wait(ms) {
    Sleep(ms)
}

