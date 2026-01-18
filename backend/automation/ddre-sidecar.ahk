; ddre-sidecar.ahk
; Low-level Actuator for DDRE Universal Automation Framework

#Persistent
#NoEnv
#SingleInstance Force
SetWorkingDir %A_ScriptDir%
SendMode Input

#Include %A_ScriptDir%\optical_core.ahk
#Include %A_ScriptDir%\acc_logic.ahk
#Include %A_ScriptDir%\iracing_logic.ahk
#Include %A_ScriptDir%\memory_core.ahk

; --- Initialization ---
FileEncoding, UTF-8
stdout := FileOpen("*", "w")
stdin := FileOpen("*", "r")

log(msg) {
    global stdout
    stdout.WriteLine("[AHK] " . msg)
    stdout.Read(0) ; Flush
}

sap_event(id, status, msg) {
    global stdout
    payload := "{""id"": """ . id . """, ""status"": """ . status . """, ""msg"": """ . msg . """}"
    stdout.WriteLine("SAP_EVENT:" . payload)
    stdout.Read(0)
}

log("Cathedral Actuator Online. Modular Logic Loaded.")

; --- Command Loop ---
SetTimer, CommandPoll, 100

CommandPoll:
    line := stdin.ReadLine()
    if (line != "") {
        ProcessCommand(line)
    }
return

ProcessCommand(json) {
    log("Processing Payload: " . json)
    
    ; Extract command information
    RegExMatch(json, """command"":""(\w+)""", commandMatch)
    command := commandMatch1
    
    RegExMatch(json, """sim"":""(\w+)""", simMatch)
    sim := simMatch1

    RegExMatch(json, """mode"":""(\w+)""", modeMatch)
    mode := modeMatch1

    ; --- MEMORY MODE ACTUATOR ---
    if (mode = "memory") {
        ; Parse additional fields if necessary (block for Heritage)
        RegExMatch(json, """block"":""([\w\\]+)""", blockMatch)
        block := blockMatch1
        
        RegExMatch(json, """address"":(\d+)", addrMatch)
        address := addrMatch1
        
        RegExMatch(json, """value"":([\d\.]+)", valMatch)
        value := valMatch1
        
        RegExMatch(json, """type"":""(\w+)""", typeMatch)
        type := typeMatch1
        
        RegExMatch(json, """pid"":(\d+)", pidMatch)
        pid := pidMatch1

        ; Build structured payload for the core
        memPayload := { "command": command, "sim": sim, "mode": mode, "address": address, "value": value, "type": type, "pid": pid, "block": block }
        
        ; Inject context if found (heritage/udp_injection)
        if InStr(json, """lineage"":""heritage""")
            memPayload.context := { "lineage": "heritage" }
        else
            memPayload.context := { "lineage": "udp_injection" }

        log("Executing Memory Ritual: " . command . " for " . sim)
        result := ExecuteMemoryRitual(memPayload)
        sap_event(command, result.status, result.msg)
        return
    }

    ; --- UI / SDK ACTUATORS (Fallback/Heritage) ---
    if (sim = "iracing") {
        if (command = "SET_PIT_FUEL") {
            RegExMatch(json, """amount"":(\d+)", match)
            Sim_iRacing_SetFuel(match1)
        }
        else if (command = "OPEN_MFD") {
            Sim_iRacing_OpenBlackBox(4)
        }
    }
    else if (sim = "acc" || sim = "acevo") {
        if (command = "SET_PIT_FUEL") {
            RegExMatch(json, """amount"":(\d+)", match)
            Sim_ACC_SetFuel(match1)
        }
        else if (command = "OPEN_MFD") {
            Sim_ACC_OpenMFD()
        }
        else if (command = "TOGGLE_REPAIRS") {
            if InStr(json, """bodywork"":true")
                Sim_ACC_ToggleRepairs("bodywork")
            if InStr(json, """suspension"":true")
                Sim_ACC_ToggleRepairs("suspension")
        }
        else if (command = "SET_PIT_TYRES") {
            RegExMatch(json, """compound"":""(\w+)""", cMatch)
            RegExMatch(json, """set"":(\d+)", sMatch)
            Sim_ACC_SetTyres(cMatch1, sMatch1)
        }
        else if (command = "EXECUTE_PITSTOP") {
            Sim_ACC_ExecutePitstop()
        }
    }
}
