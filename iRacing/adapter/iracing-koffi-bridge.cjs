/**
 * iRacing Sovereign Koffi Bridge
 * 
 * Internalized Win32 Shared Memory and Koffi binding logic.
 * 100% self-contained and sovereign.
 */

let koffi = null;
let kernel32 = null;
let user32 = null;

async function loadKoffi() {
    if (koffi) return { koffi, kernel32, user32 };
    koffi = require('koffi');

    const k32Lib = koffi.load('kernel32.dll');
    const u32Lib = koffi.load('user32.dll');

    koffi.alias('HANDLE', 'void*');
    koffi.alias('HWND', 'void*');

    kernel32 = {
        OpenFileMappingA: k32Lib.stdcall('OpenFileMappingA', 'HANDLE', ['uint32', 'int', 'str']),
        MapViewOfFile: k32Lib.stdcall('MapViewOfFile', 'void*', ['HANDLE', 'uint32', 'uint32', 'uint32', 'size_t']),
        UnmapViewOfFile: k32Lib.stdcall('UnmapViewOfFile', 'int', ['void*']),
        CloseHandle: k32Lib.stdcall('CloseHandle', 'HANDLE', ['HANDLE'])
    };

    user32 = {
        RegisterWindowMessageA: u32Lib.stdcall('RegisterWindowMessageA', 'uint32', ['str']),
        SendMessageA: u32Lib.stdcall('SendMessageA', 'int', ['HWND', 'uint32', 'size_t', 'size_t'])
    };

    return { koffi, kernel32, user32 };
}

module.exports = { loadKoffi };
