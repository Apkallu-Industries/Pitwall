; memory_core.ahk (v2)
; Cathedral Sovereign Memory Actuator
; Part of the UAF Phase 4

#Include "optical_core.ahk"

/**
 * Sovereign Memory API
 */

global PROCESS_VM_READ := 0x10
global PROCESS_VM_WRITE := 0x20
global PROCESS_VM_OPERATION := 0x08
global PROCESS_QUERY_INFORMATION := 0x0400
global PROCESS_ALL_ACCESS := 0x1F0FFF

/**
 * Get a handle to a process by PID
 */
GetProcessHandle(pid) {
    hProcess := DllCall("OpenProcess", "UInt", PROCESS_VM_READ | PROCESS_VM_WRITE | PROCESS_VM_OPERATION | PROCESS_QUERY_INFORMATION, "Int", false, "UInt", pid, "Ptr")
    return hProcess
}

/**
 * Close a process handle
 */
CloseProcessHandle(hProcess) {
    DllCall("CloseHandle", "Ptr", hProcess)
}

/**
 * Read memory from a process
 */
ReadMemory(hProcess, address, type := "Float") {
    size := (type = "Float" || type = "Int") ? 4 : (type = "Double" || type = "Int64") ? 8 : 1
    buf := Buffer(size, 0)
    if !DllCall("ReadProcessMemory", "Ptr", hProcess, "Ptr", address, "Ptr", buf, "Ptr", size, "Ptr", 0) {
        return false
    }
    return NumGet(buf, 0, type)
}

/**
 * Write memory to a process
 */
WriteMemory(hProcess, address, value, type := "Float") {
    size := (type = "Float" || type = "Int") ? 4 : (type = "Double" || type = "Int64") ? 8 : 1
    buf := Buffer(size, 0)
    NumPut(type, value, buf, 0)
    if !DllCall("WriteProcessMemory", "Ptr", hProcess, "Ptr", address, "Ptr", buf, "Ptr", size, "Ptr", 0) {
        return false
    }
    return true
}

/**
 * Shared Memory API (For Heritage Lineage)
 */

WriteSharedMemory(mapName, offset, value, type := "Float") {
    ; Open the file mapping
    ; Using OpenFileMappingA (ANSI) for compatibility with legacy sim shared memory names
    hMap := DllCall("OpenFileMappingA", "UInt", 0x2, "Int", false, "AStr", mapName, "Ptr")
    if (!hMap)
        return false

    ; Map view of file
    pView := DllCall("MapViewOfFile", "Ptr", hMap, "UInt", 0x2, "UInt", 0, "UInt", 0, "Ptr", 0)
    if (!pView) {
        DllCall("CloseHandle", "Ptr", hMap)
        return false
    }

    ; Write value
    ; NumPut(Type, Value, Target, [Offset])
    NumPut(type, value, pView, offset)

    ; Perception Stage: Read back
    ; NumGet(Source, [Offset], Type)
    actual := NumGet(pView, offset, type)

    ; Cleanup
    DllCall("UnmapViewOfFile", "Ptr", pView)
    DllCall("CloseHandle", "Ptr", hMap)

    return (actual = value)
}

/**
 * SAP-Compliant Memory Ritual Handler
 */
ExecuteMemoryRitual(payload) {
    ; payload keys: mode, sim, address/offset, value, type, pid, context
    
    lineage := payload["context"]["lineage"]
    command := payload["command"]
    
    if (lineage = "heritage") {
        ; Heritage uses named ShM blocks
        ; We need to figure out which block (graphics/static) from the address?
        ; For now, we'll assume the address passed is an offset, 
        ; and we might need the block name in the payload.
        
        block := payload.Has("block") ? payload["block"] : "Local\acpmf_graphics"
        if !InStr(block, "Local\")
            block := "Local\" block

        address := Integer(payload["address"])
        value := payload["value"] + 0 ; force number
        type := payload["type"]

        success := WriteSharedMemory(block, address, value, type)
        if (success) {
            return { status: "SUCCESS", msg: "ShM block " block " updated at offset " address }
        } else {
            return { status: "FAILURE", msg: "Failed to write to ShM block " block }
        }
    }
    else {
        ; UDP Lineage uses Direct Process Injection
        pid := Integer(payload["pid"])
        hProcess := GetProcessHandle(pid)
        if (!hProcess) {
            return { status: "FAILURE", msg: "Could not open process handle for PID " pid }
        }

        address := Integer(payload["address"])
        value := payload["value"] + 0
        type := payload["type"]

        success := WriteMemory(hProcess, address, value, type)
        
        if (success) {
            readback := ReadMemory(hProcess, address, type)
            ; Simple equality check might fail for floats due to precision, but usually okay for set/get same value
            if (readback = value) {
                CloseProcessHandle(hProcess)
                return { status: "SUCCESS", msg: "Process memory updated at " address }
            } else {
                CloseProcessHandle(hProcess)
                return { status: "FAILURE", msg: "Readback verification failed", expected: value, actual: readback }
            }
        }

        CloseProcessHandle(hProcess)
        return { status: "FAILURE", msg: "WriteProcessMemory failed" }
    }
}
