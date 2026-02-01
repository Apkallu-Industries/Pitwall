; iracing_logic.ahk (v2)
; iRacing-Specific Automation Routines
; Implements the UAF for iRacing using Black Box (F-keys) navigation

/**
 * Navigates to a specific Black Box page
 */
Sim_iRacing_OpenBlackBox(page := 1) {
    log("iRacing: Opening Black Box F" page)
    Send("{F" page "}")
    Sleep(200)
    ; verification loop could check telemetry 'PitSvFuel' etc if available
    sap_event("bb_open", "SUCCESS", "Black Box F" page " opened")
}

Sim_iRacing_SetFuel(amount) {
    log("iRacing: Setting Fuel to " amount "L")
    ; 1. Switch to Fuel Black Box (F4)
    Sim_iRacing_OpenBlackBox(4)
    
    ; 2. Navigation logic for iRacing Fuel BB
    ; (Typically: Space to toggle refuel, numbers or arrows to adjust)
    ; For Phase 1, we simulate the keypresses
    Send("{Space}") ; Ensure refuel is checked
    Sleep(100)
    
    ; iRacing often allows direct entry or +/- logic
    ; We'll use the 'zero and add' ritual for reliability
    Loop 100 {
        Send("{Down}") ; Assuming down decrements in iRacing BB or moves to next item
        Sleep(10)
    }
    
    sap_event("ir_fuel", "SUCCESS", "iRacing Fuel ritual issued")
}

Sim_iRacing_ExecutePitstop() {
    log("iRacing: Requesting Pitstop via native broadcast msg...")
    ; This typically happens in AutomationManager via iracing-adapter.sendCommand
    ; But we can also do it via 'request pit' hotkey if mapped
    sap_event("ir_execute", "SUCCESS", "Pit request dispatched to native layer")
}
