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
        if (command = "SET_PIT_FUEL") {
            amount := GetJsonField(json, "amount")
            Sim_iRacing_SetFuel(amount)
        } else if (command = "OPEN_MFD") {
            Sim_iRacing_OpenBlackBox(4)
        } else if (command = "SET_PIT_TIRES") {
            location := GetJsonField(json, "location") ; "all", "left", "right"
            Sim_iRacing_SetTires("soft", location)     ; Compound ignored for iRacing chat macros currently
        } else if (command = "SET_PIT_EXTRAS") {
            if InStr(json, '"windshield":true')
                Sim_iRacing_SetWindshield(true)
            if InStr(json, '"fastRepair":true')
                Sim_iRacing_SetFastRepair(true)
        } else if (command = "CLEAR_PIT_COMMANDS") {
            Sim_iRacing_ClearPitCommands()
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