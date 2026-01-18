; optical_core.ahk
; Cathedral AHK Optical Search Core
; Provides deterministic image recognition for simulator UI automation

global kAssetDir := A_ScriptDir . "\assets\"

/**
 * Find an image on screen with tolerance
 * Returns [x, y] or false
 */
FindImage(imageName, sim := "acc", searchArea := false) {
    path := kAssetDir . sim . "\" . imageName . ".png"
    if !FileExist(path) {
        path := kAssetDir . sim . "\" . imageName . ".jpg"
        if !FileExist(path) {
            return false
        }
    }

    if (searchArea) {
        ImageSearch, x, y, searchArea[1], searchArea[2], searchArea[3], searchArea[4], *100 %path%
    } else {
        ImageSearch, x, y, 0, 0, A_ScreenWidth, A_ScreenHeight, *100 %path%
    }

    if (ErrorLevel = 0) {
        return [x, y]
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
        Sleep, 100
    }
    return false
}
