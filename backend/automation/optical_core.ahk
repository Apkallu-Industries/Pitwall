; optical_core.ahk (v2)
; Cathedral AHK Optical Search Core
; Provides deterministic image recognition for simulator UI automation

; Global variable declaration for module-level scope
if !IsSet(kAssetDir)
    global kAssetDir := A_ScriptDir "\assets\"

/**
 * Find an image on screen with tolerance
 * Returns [x, y] or false
 */
FindImage(imageName, sim := "acc", searchArea := false) {
    path := kAssetDir sim "\" imageName ".png"
    if !FileExist(path) {
        path := kAssetDir sim "\" imageName ".jpg"
        if !FileExist(path) {
            return false
        }
    }

    foundX := 0
    foundY := 0
    result := false

    try {
        if (searchArea) {
            result := ImageSearch(&foundX, &foundY, searchArea[1], searchArea[2], searchArea[3], searchArea[4], "*100 " path)
        } else {
            result := ImageSearch(&foundX, &foundY, 0, 0, A_ScreenWidth, A_ScreenHeight, "*100 " path)
        }
    } catch {
        return false
    }

    if (result) {
        return [foundX, foundY]
    }
    return false
}

/**
 * Wait for an image to appear
 */
WaitForImage(imageName, sim := "acc", timeoutMs := 2000) {
    start := A_TickCount
    while (A_TickCount - start < timeoutMs) {
        pos := FindImage(imageName, sim)
        if (pos) {
            return pos
        }
        Sleep(100)
    }
    return false
}
