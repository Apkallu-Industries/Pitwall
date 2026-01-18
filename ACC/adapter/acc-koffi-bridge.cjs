/**
 * ACC Sovereign Koffi Bridge
 * 
 * Internalized Win32 Shared Memory and Koffi Struct reading logic.
 * This file is 100% self-contained and sovereign.
 */

const EventEmitter = require('events');

let koffi = null;
let kernel32 = null;

const FILE_MAP_READ = 0x0004;

async function loadKoffi() {
    if (koffi) return { koffi, kernel32 };
    koffi = require('koffi');
    const k32Lib = koffi.load('kernel32.dll');
    kernel32 = {
        OpenFileMappingW: k32Lib.stdcall('OpenFileMappingW', 'void *', ['uint32', 'int', 'str16']),
        MapViewOfFile: k32Lib.stdcall('MapViewOfFile', 'void *', ['void *', 'uint32', 'uint32', 'uint32', 'size_t']),
        UnmapViewOfFile: k32Lib.stdcall('UnmapViewOfFile', 'int', ['void *']),
        CloseHandle: k32Lib.stdcall('CloseHandle', 'int', ['void *'])
    };
    return { koffi, kernel32 };
}

function transformFieldsToPaddedObject(k, fields) {
    const members = {};
    let currentOffset = 0;
    let padCount = 0;
    const sortedFields = [...fields].sort((a, b) => (a.offset || 0) - (b.offset || 0));

    sortedFields.forEach(f => {
        const targetOffset = f.offset !== undefined ? f.offset : currentOffset;
        if (targetOffset > currentOffset) {
            const gap = targetOffset - currentOffset;
            members[`_pad${padCount++}`] = `uint8_t[${gap}]`;
            currentOffset += gap;
        }
        members[f.name] = f.type;
        try {
            currentOffset += k.sizeof(f.type);
        } catch (e) { }
    });
    return members;
}

async function createKoffiStruct(schema, structKey) {
    const { koffi: k } = await loadKoffi();

    if (schema.types) {
        for (const [name, def] of Object.entries(schema.types)) {
            try { k.struct(name, transformFieldsToPaddedObject(k, def.fields)); } catch (e) { }
        }
    }

    const def = schema.structs[structKey];
    const koffiMembers = transformFieldsToPaddedObject(k, def.fields);
    const structName = `acc_${structKey}_${Date.now()}`;
    const Struct = def.pack ? k.pack(structName, koffiMembers, def.pack) : k.struct(structName, koffiMembers);

    return { Struct, size: k.sizeof(Struct) };
}

class SovereignMemoryReader extends EventEmitter {
    constructor(mapName, structConfig) {
        super();
        this.mapName = mapName;
        this.structConfig = structConfig;
        this.handle = null;
        this.view = null;
        this.isRunning = false;
    }

    async start() {
        if (this.isRunning) return;
        const { kernel32: k32 } = await loadKoffi();
        this.handle = k32.OpenFileMappingW(FILE_MAP_READ, 0, this.mapName);
        if (!this.handle || (typeof this.handle === 'object' && this.handle.isNull?.())) {
            throw new Error(`Mapping not found: ${this.mapName}`);
        }
        this.view = k32.MapViewOfFile(this.handle, FILE_MAP_READ, 0, 0, 0);
        if (!this.view || (typeof this.view === 'object' && this.view.isNull?.())) {
            if (this.handle) k32.CloseHandle(this.handle);
            throw new Error(`Map view failed: ${this.mapName}`);
        }
        this.isRunning = true;
    }

    stop() {
        if (this.view) kernel32.UnmapViewOfFile(this.view);
        if (this.handle) kernel32.CloseHandle(this.handle);
        this.view = null;
        this.handle = null;
        this.isRunning = false;
    }

    read() {
        if (!this.isRunning || !this.view) return null;
        try { return koffi.decode(this.view, this.structConfig.Struct); } catch (e) { return null; }
    }
}

module.exports = {
    createKoffiStruct,
    SovereignMemoryReader
};
