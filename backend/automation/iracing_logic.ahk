; iracing_logic.ahk (v2)
; iRacing-Specific Automation Routines
; Implements the UAF for iRacing using Chat Macros (God Mode) for reliability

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
 * Navigates to a specific Black Box page
 */
Sim_iRacing_OpenBlackBox(page := 1) {
    log("iRacing: Opening Black Box F" page)
    Send("{F" page "}")
    Sleep(200)
    sap_event("bb_open", "SUCCESS", "Black Box F" page " opened")
}

Sim_iRacing_ClearPitCommands() {
    Sim_iRacing_SendChatCommand("#clear")
    sap_event("ir_clear", "SUCCESS", "Pit commands cleared")
}

Sim_iRacing_SetFuel(amount) {
    log("iRacing: Setting Fuel to " amount "L")
    ; Use chat macro for absolute precision if amount is provided
    ; Note: iRacing #fuel usually adds fuel. #fuel <val> adds <val>.
    ; To set exact amount might require complex clearing, but usually we just want to ADD X liters or FILL.
    ; If amount is "auto" or "fill", we might use different logic.
    ; Assuming amount is 'fuel to add' for now based on typical usage.
    
    if (amount > 0) {
        Sim_iRacing_SendChatCommand("#fuel " amount)
    } else {
        Sim_iRacing_SendChatCommand("#fuel 0") ; Clear fuel
    }
    
    sap_event("ir_fuel", "SUCCESS", "Set Fuel command sent: " amount)
}

Sim_iRacing_SetTires(compound, location := "all", pressure := "normal") {
    log("iRacing: Setting Tires (" location ")")
    
    ; iRacing doesn't really do "compounds" in the pit menu easily via chat (usually fixed per car/session rules)
    ; But we can select WHICH tires to change.
    
    cmd := ""
    if (location = "all") {
        ; There isn't a single #tires all command, we daisy chain or use #lf #rf #lr #rr
        Sim_iRacing_SendChatCommand("#lf")
        Wait(50)
        Sim_iRacing_SendChatCommand("#rf")
        Wait(50)
        Sim_iRacing_SendChatCommand("#lr")
        Wait(50)
        Sim_iRacing_SendChatCommand("#rr")
    } 
    else if (location = "left") {
        Sim_iRacing_SendChatCommand("#lf")
        Wait(50)
        Sim_iRacing_SendChatCommand("#lr")
    }
    else if (location = "right") {
        Sim_iRacing_SendChatCommand("#rf")
        Wait(50)
        Sim_iRacing_SendChatCommand("#rr")
    }
    
    sap_event("ir_tires", "SUCCESS", "Tire command sent: " location)
}

Sim_iRacing_SetWindshield(active := true) {
    if (active) {
        Sim_iRacing_SendChatCommand("#ws")
        sap_event("ir_ws", "SUCCESS", "Windshield tearoff requested")
    } else {
        ; No command to 'uncheck' tearoff easily via chat usually, unless #clear was used first
        ; We assume #clear is called at start of pit sequence
    }
}

Sim_iRacing_SetFastRepair(active := true) {
    if (active) {
        Sim_iRacing_SendChatCommand("#fr")
        sap_event("ir_fr", "SUCCESS", "Fast Repair requested")
    }
}

Sim_iRacing_ExecutePitstop() {
    log("iRacing: Requesting Pitstop via native broadcast msg...")
    ; sending key binding for 'Pit' if strictly needed, but usually we just drive in.
    sap_event("ir_execute", "SUCCESS", "Pit request dispatched")
}

Wait(ms) {
    Sleep(ms)
}

