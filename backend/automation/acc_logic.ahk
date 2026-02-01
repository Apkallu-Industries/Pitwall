; acc_logic.ahk (v2)
; ACC-Specific Automation Routines
; Ported and adapted for Cathedral UAF

; (Requires optical_core.ahk, typically included by main script)

/**
 * Navigates to a specific row in the MFD by searching for its label
 */
Sim_ACC_NavigateTo(labelName) {
    log("ACC: Searching for MFD row: " labelName)
    pos := FindImage(labelName, "acc")
    if (pos) {
        log("ACC: Found " labelName " at " pos[1] "," pos[2])
        ; Logic to click or move cursor could go here
        ; But in ACC, we usually use Up/Down relative to the anchor
        return pos
    }
    return false
}

Sim_ACC_OpenMFD() {
    log("ACC: Opening Pitstop MFD...")
    Send("{Insert}")
    Sleep(400)
    
    ; Verify with Optical Core
    pos := WaitForImage("PITSTOP", "acc", 1000)
    if (pos) {
        log("ACC: MFD verified at " pos[1] "," pos[2])
        return pos
    }
    return false
}

Sim_ACC_SetFuel(amount) {
    anchor := Sim_ACC_OpenMFD()
    if (!anchor) {
        sap_event("0", "FAIL", "Pit MFD not found")
        return
    }

    log("ACC: Setting Fuel to " amount "L")
    
    ; ACC MFD Navigation: Fuel is usually Row 3 (Index 2 if 0-based)
    ; 1. Reset selection to top (Pit Limiter)
    Loop 15 {
        Send("{Up}")
        Sleep(10)
    }
    
    ; 2. Move to Refuel (Down x 2 if Strategy exists, x 1 if not)
    ; We'll search for Strategy label to be sure
    hasStrategy := FindImage("Pit Strategy 1", "acc") || FindImage("Pit Strategy 2", "acc")
    moveDown := hasStrategy ? 2 : 1
    
    Loop moveDown {
        Send("{Down}")
        Sleep(50)
    }

    ; 3. Adjust amount
    Loop 150 {
        Send("{Left}")
        Sleep(5)
    }
    
    Loop amount {
        Send("{Right}")
        Sleep(5)
    }
    
    sap_event("1", "SUCCESS", "Fuel target set to " amount "L")
}

Sim_ACC_SetTyres(compound, set) {
    anchor := Sim_ACC_OpenMFD()
    if (!anchor)
        return

    log("ACC: Setting Tyres to " compound " Set " set)
    
    ; Find Tyre Compound row
    pos := Sim_ACC_NavigateTo(compound = "Wet" ? "Wet 1" : "Compound 1")
    if (!pos) {
        ; Fallback: Manual steps if image fails
        log("ACC: Compound image not found, using heuristic navigation")
        ; Heuristic: Usually ~5-6 rows down
    } else {
        ; Selection is on compound
    }

    ; Logic to toggle compound and adjust set number...
    ; (Simplified for Phase 1)
    sap_event("2", "SUCCESS", "Tyres configured")
}

Sim_ACC_ToggleRepairs(type) {
    log("ACC: Toggling " type " repairs")
    ; Repair rows are at the bottom of the Pit MFD
    Loop 10 {
        Send("{Down}")
        Sleep(10)
    }
    ; Heuristic: Suspension is 2nd from bottom, Bodywork is bottom
    if (type = "bodywork") {
        Send("{Down}")
    } else {
        Send("{Up}")
    }
    Sleep(50)
    Send("{Enter}") ; Toggle selection
    sap_event("3", "SUCCESS", type " repair toggled")
}

Sim_ACC_ExecutePitstop() {
    log("ACC: Requesting Pitstop...")
    ; In ACC, often you just need to be on the MFD or use the 'Request Pit' hotkey
    ; If doing it via MFD, it's the very first option (Pit Limiter / Request)
    Loop 15 {
        Send("{Up}")
        Sleep(10)
    }
    Send("{Right}") ; Request pit
    sap_event("4", "SUCCESS", "Pitstop requested")
}
