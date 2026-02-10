; ddre-sidecar.ahk (AutoHotkey v2)
#SingleInstance Force
SetWorkingDir A_ScriptDir
SendMode "Input"
FileEncoding "UTF-8"

; --- Includes ---
#Include "optical_core.ahk"
#Include "acc_logic.ahk"
#Include "iracing_logic.ahk"
#Include "memory_core.ahk"

; --- STDIN / STDOUT (Robust v2 Redirection) ---
try {
    stdout := FileOpen(DllCall("GetStdHandle", "Int", -11, "Ptr"), "h", "UTF-8")
    stdin  := FileOpen(DllCall("GetStdHandle", "Int", -10, "Ptr"), "h", "UTF-8")
} catch {
    stdout := { WriteLine: (*) => 0, Flush: (*) => 0 }
    stdin  := { ReadLine: (*) => "" }
}

log(msg) {
    global stdout
    try {
        stdout.WriteLine("[AHK] " msg)
        stdout.Flush()
    }
}

sap_event(id, status, msg) {
    global stdout
    payload := Format('{{"id":"{}","status":"{}","msg":"{}"}}', id, status, msg)
    try {
        stdout.WriteLine("SAP_EVENT:" payload)
        stdout.Flush()
    }
}

log("Cathedral Actuator Online. Modular Logic Loaded.")

; --- Command Loop ---
SetTimer(CommandPoll, 100)

CommandPoll() {
    global stdin
    try {
        line := stdin.ReadLine()
        if (line != "" && !line == "") {
            ProcessCommand(line)
        }
    } catch {
        ; Pipe closed or empty — ignore
    }
}

ProcessCommand(json) {
    log("Processing Payload: " json)

    ; --- Extract fields safely ---
    command := GetJsonField(json, "command")
    sim     := GetJsonField(json, "sim")
    mode    := GetJsonField(json, "mode")

    ; --- MEMORY MODE ---
    if (mode = "memory") {
        memPayload := Map()
        memPayload["command"] := command
        memPayload["sim"]     := sim
        memPayload["mode"]    := mode
        memPayload["block"]   := GetJsonField(json, "block")
        memPayload["address"] := GetJsonField(json, "address")
        memPayload["value"]   := GetJsonField(json, "value")
        memPayload["type"]    := GetJsonField(json, "type")
        memPayload["pid"]     := GetJsonField(json, "pid")

        lineage := InStr(json, '"lineage":"heritage"') ? "heritage" : "udp_injection"
        memPayload["context"] := Map("lineage", lineage)

        log("Executing Memory Ritual: " command " for " sim)
        result := ExecuteMemoryRitual(memPayload)
        sap_event(command, result.status, result.msg)
        return
    }

    ; --- UI / SDK ACTUATORS ---
    if (sim = "iracing") {
        ; ═══════════════════════════════════════════════════════════════════
        ; FUEL COMMANDS
        ; ═══════════════════════════════════════════════════════════════════
        if (command = "SET_PIT_FUEL") {
            amount := GetJsonField(json, "amount")
            Sim_iRacing_SetFuel(amount)
        } 
        else if (command = "SET_AUTO_FUEL") {
            Sim_iRacing_SetAutoFuel(true)
        }
        else if (command = "CLEAR_PIT_COMMANDS") {
            Sim_iRacing_ClearPitCommands()
        }
        
        ; ═══════════════════════════════════════════════════════════════════
        ; TIRE COMMANDS
        ; ═══════════════════════════════════════════════════════════════════
        else if (command = "SET_PIT_TIRES") {
            location := GetJsonField(json, "location")
            Sim_iRacing_SetTires("soft", location)
        }
        else if (command = "CLEAR_TIRES") {
            Sim_iRacing_ClearTires()
        }
        else if (command = "SET_TIRE_PRESSURE") {
            corner := GetJsonField(json, "corner")
            pressure := GetJsonField(json, "pressure")
            Sim_iRacing_SetTirePressure(corner, pressure)
        }
        else if (command = "SET_COMPOUND") {
            compound := GetJsonField(json, "compound")
            Sim_iRacing_SetCompound(compound)
        }
        
        ; ═══════════════════════════════════════════════════════════════════
        ; PIT-STOP ADJUSTMENTS (ARB, Wing)
        ; ═══════════════════════════════════════════════════════════════════
        else if (command = "SET_FRONT_ARB") {
            direction := GetJsonField(json, "direction")
            steps := GetJsonField(json, "steps")
            steps := steps != "" ? steps : 1
            Sim_iRacing_SetFrontARB(direction, steps)
        }
        else if (command = "SET_REAR_ARB") {
            direction := GetJsonField(json, "direction")
            steps := GetJsonField(json, "steps")
            steps := steps != "" ? steps : 1
            Sim_iRacing_SetRearARB(direction, steps)
        }
        else if (command = "SET_REAR_WING") {
            direction := GetJsonField(json, "direction")
            steps := GetJsonField(json, "steps")
            steps := steps != "" ? steps : 1
            Sim_iRacing_SetRearWing(direction, steps)
        }
        
        ; ═══════════════════════════════════════════════════════════════════
        ; IN-CAR ADJUSTMENTS (Brake Bias, TC, ABS, Throttle Map)
        ; ═══════════════════════════════════════════════════════════════════
        else if (command = "SET_BRAKE_BIAS") {
            direction := GetJsonField(json, "direction")
            steps := GetJsonField(json, "steps")
            steps := steps != "" ? steps : 1
            Sim_iRacing_SetBrakeBias(direction, steps)
        }
        else if (command = "SET_TC") {
            direction := GetJsonField(json, "direction")
            steps := GetJsonField(json, "steps")
            steps := steps != "" ? steps : 1
            Sim_iRacing_SetTC(direction, steps)
        }
        else if (command = "SET_THROTTLE_MAP") {
            direction := GetJsonField(json, "direction")
            steps := GetJsonField(json, "steps")
            steps := steps != "" ? steps : 1
            Sim_iRacing_SetThrottleMap(direction, steps)
        }
        else if (command = "SET_ABS") {
            direction := GetJsonField(json, "direction")
            steps := GetJsonField(json, "steps")
            steps := steps != "" ? steps : 1
            Sim_iRacing_SetABS(direction, steps)
        }
        else if (command = "SET_DISPLAY_PAGE") {
            direction := GetJsonField(json, "direction")
            steps := GetJsonField(json, "steps")
            steps := steps != "" ? steps : 1
            Sim_iRacing_SetDisplayPage(direction, steps)
        }
        
        ; ═══════════════════════════════════════════════════════════════════
        ; EXTRAS
        ; ═══════════════════════════════════════════════════════════════════
        else if (command = "SET_PIT_EXTRAS") {
            if InStr(json, '"windshield":true')
                Sim_iRacing_SetWindshield(true)
            if InStr(json, '"fastRepair":true')
                Sim_iRacing_SetFastRepair(true)
        }
        else if (command = "SET_WINDSHIELD") {
            Sim_iRacing_SetWindshield(true)
        }
        else if (command = "SET_FAST_REPAIR") {
            Sim_iRacing_SetFastRepair(true)
        }
        
        ; ═══════════════════════════════════════════════════════════════════
        ; BLACK BOX NAVIGATION
        ; ═══════════════════════════════════════════════════════════════════
        else if (command = "OPEN_MFD" || command = "OPEN_BLACK_BOX") {
            page := GetJsonField(json, "page")
            page := page != "" ? page : 4
            Sim_iRacing_OpenBlackBox(page)
        }
        else if (command = "CLOSE_BLACK_BOX") {
            Sim_iRacing_CloseBlackBox()
        }
        else if (command = "BB_NAVIGATE") {
            direction := GetJsonField(json, "direction")
            steps := GetJsonField(json, "steps")
            steps := steps != "" ? steps : 1
            Sim_iRacing_Navigate(direction, steps)
        }
        else if (command = "BB_ADJUST") {
            direction := GetJsonField(json, "direction")
            steps := GetJsonField(json, "steps")
            steps := steps != "" ? steps : 1
            Sim_iRacing_AdjustValue(direction, steps)
        }
        else if (command = "BB_SELECT") {
            Sim_iRacing_Select()
        }
        else if (command = "BB_TOGGLE") {
            Sim_iRacing_ToggleCheckbox()
        }
        
        ; ═══════════════════════════════════════════════════════════════════
        ; RADIO
        ; ═══════════════════════════════════════════════════════════════════
        else if (command = "SET_RADIO_CHANNEL") {
            channel := GetJsonField(json, "channel")
            Sim_iRacing_SetRadioChannel(channel)
        }
    }

    if (sim = "acc" || sim = "acevo") {
        if (command = "SET_PIT_FUEL") {
            amount := GetJsonField(json, "amount")
            Sim_ACC_SetFuel(amount)
        }
        else if (command = "OPEN_MFD") {
            Sim_ACC_OpenMFD()
        }
        else if (command = "TOGGLE_REPAIRS") {
            if InStr(json, '"bodywork":true')
                Sim_ACC_ToggleRepairs("bodywork")
            if InStr(json, '"suspension":true')
                Sim_ACC_ToggleRepairs("suspension")
        }
        else if (command = "SET_PIT_TYRES") {
            compound := GetJsonField(json, "compound")
            setNum   := GetJsonField(json, "set")
            Sim_ACC_SetTyres(compound, setNum)
        }
        else if (command = "EXECUTE_PITSTOP") {
            Sim_ACC_ExecutePitstop()
        }
    }
}

; --- JSON FIELD EXTRACTOR (Safe for AHK v2) ---
GetJsonField(json, key) {
    pattern := '"' key '":("?)([^",}]+)\1'
    if RegExMatch(json, pattern, &m)
        return m[2]
    return ""
}