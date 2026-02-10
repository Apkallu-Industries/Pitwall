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
        OpenFileMappingA: k32Lib.func('__stdcall', 'OpenFileMappingA', 'HANDLE', ['uint32', 'int', 'str']),
        MapViewOfFile: k32Lib.func('__stdcall', 'MapViewOfFile', 'void*', ['HANDLE', 'uint32', 'uint32', 'uint32', 'size_t']),
        UnmapViewOfFile: k32Lib.func('__stdcall', 'UnmapViewOfFile', 'int', ['void*']),
        CloseHandle: k32Lib.func('__stdcall', 'CloseHandle', 'HANDLE', ['HANDLE'])
    };

    user32 = {
        RegisterWindowMessageA: u32Lib.func('__stdcall', 'RegisterWindowMessageA', 'uint32', ['str']),
        SendMessageA: u32Lib.func('__stdcall', 'SendMessageA', 'int', ['HWND', 'uint32', 'size_t', 'size_t']),
        FindWindowA: u32Lib.func('__stdcall', 'FindWindowA', 'HWND', ['str', 'str'])
    };

    return { koffi, kernel32, user32 };
}

module.exports = { loadKoffi };
