/**
 * iRacing Native N-API Addon
 * Modern shared memory telemetry reader for iRacing
 * 
 * Features:
 * - Runtime memory map detection
 * - Triple buffer selection (freshest data)
 * - Type-safe variable decoding
 * - YAML session info caching
 * - Clean shutdown handling
 */

#include <napi.h>
#include <windows.h>
#include <string>
#include <memory>
#include <unordered_map>
#include <vector>
#include <sstream>
#include <cstring>
#include <cmath>

// Include the iRacing SDK header
#include "irsdk_defines.h"

// Forward declarations
namespace IRacingAddon {
    class MemoryMapReader;
    class IRacingReader;
}

namespace IRacingAddon {

/**
 * MemoryMapReader - Low-level shared memory access
 */
class MemoryMapReader {
private:
    HANDLE hMapFile;
    LPVOID pMapData;
    const irsdk_header* header;
    bool isValid;
    std::string lastMapName;
    
public:
    MemoryMapReader() : hMapFile(nullptr), pMapData(nullptr), header(nullptr), isValid(false) {}
    
    ~MemoryMapReader() {
        cleanup();
    }
    
    void cleanup() {
        if (pMapData) {
            UnmapViewOfFile(pMapData);
            pMapData = nullptr;
        }
        if (hMapFile) {
            CloseHandle(hMapFile);
            hMapFile = nullptr;
        }
        header = nullptr;
        isValid = false;
        lastMapName.clear();
    }
    
    bool openMemoryMap() {
        cleanup();
        
        // Try different memory map names in order of preference
        const char* mapNames[] = {
            "Local\\IRSDKMemMapFileName",
            "Local\\IRSDKMemMapFileName_8", 
            "Local\\IRSDKMemMapFileName_16",
            "IRSDKMemMapFileName"
        };
        
        for (const char* mapName : mapNames) {
            hMapFile = OpenFileMappingA(FILE_MAP_READ, FALSE, mapName);
            if (hMapFile != nullptr) {
                pMapData = MapViewOfFile(hMapFile, FILE_MAP_READ, 0, 0, 0);
                if (pMapData != nullptr) {
                    header = static_cast<const irsdk_header*>(pMapData);
                    
                    // Validate header
                    if (header && header->ver >= IRSDK_VER && 
                        header->status >= 0 && header->numVars > 0) {
                        isValid = true;
                        lastMapName = mapName;
                        return true;
                    }
                    
                    UnmapViewOfFile(pMapData);
                    pMapData = nullptr;
                    header = nullptr;
                }
                CloseHandle(hMapFile);
                hMapFile = nullptr;
            }
        }
        
        return false;
    }
    
    bool isDataValid() const {
        return isValid && header && 
               (header->status & irsdk_stConnected) &&
               header->numVars > 0;
    }
    
    const void* getFreshestData() const {
        if (!isDataValid()) return nullptr;
        
        // Find the buffer with the highest tick count (most recent)
        int latestTick = -1;
        int bufferIndex = -1;
        
        for (int i = 0; i < header->numBuf && i < IRSDK_MAX_BUFS; i++) {
            if (header->varBuf[i].tickCount > latestTick) {
                latestTick = header->varBuf[i].tickCount;
                bufferIndex = i;
            }
        }
        
        if (bufferIndex >= 0 && latestTick >= 0) {
            const char* dataPtr = static_cast<const char*>(pMapData) + header->varBuf[bufferIndex].bufOffset;
            return dataPtr;
        }
        
        return nullptr;
    }
    
    const irsdk_header* getHeader() const { return header; }
    
    std::string getSessionData() const {
        if (!isDataValid() || header->sessionInfoLen <= 0) return "";
        
        const char* sessionPtr = static_cast<const char*>(pMapData) + header->sessionInfoOffset;
        return std::string(sessionPtr, static_cast<size_t>(header->sessionInfoLen));
    }
    
    int getCurrentTick() const {
        if (!isDataValid()) return -1;
        
        int latestTick = -1;
        for (int i = 0; i < header->numBuf && i < IRSDK_MAX_BUFS; i++) {
            if (header->varBuf[i].tickCount > latestTick) {
                latestTick = header->varBuf[i].tickCount;
            }
        }
        return latestTick;
    }
    
    std::string getConnectionInfo() const {
        if (!isValid) return "Not connected";
        
        std::ostringstream info;
        info << "Connected via: " << lastMapName;
        if (header) {
            info << " | Status: " << header->status;
            info << " | Variables: " << header->numVars;
            info << " | Version: " << header->ver;
            info << " | Tick: " << getCurrentTick();
        }
        return info.str();
    }
};

/**
 * IRacingReader - High-level telemetry reader
 */
class IRacingReader {
private:
    MemoryMapReader memMap;
    std::unordered_map<std::string, irsdk_varHeader> variableCache;
    std::string sessionYaml;
    int lastSessionUpdate;
    int lastVariableOffset;
    
    // Helper functions
    int getTypeSize(int type) const {
        switch (type) {
            case irsdk_char: return 1;
            case irsdk_bool: return 1;
            case irsdk_int: return 4;
            case irsdk_bitField: return 4;
            case irsdk_float: return 4;
            case irsdk_double: return 8;
            default: return 0;
        }
    }
    
    Napi::Value decodeSingleValue(Napi::Env env, const void* ptr, int type) const {
        if (!ptr) return env.Undefined();
        
        switch (type) {
            case irsdk_char: {
                const char* charPtr = static_cast<const char*>(ptr);
                return Napi::String::New(env, std::string(charPtr, 1));
            }
            case irsdk_bool: {
                const bool* boolPtr = static_cast<const bool*>(ptr);
                return Napi::Boolean::New(env, *boolPtr);
            }
            case irsdk_int: {
                const int* intPtr = static_cast<const int*>(ptr);
                return Napi::Number::New(env, *intPtr);
            }
            case irsdk_bitField: {
                const int* intPtr = static_cast<const int*>(ptr);
                return Napi::Number::New(env, *intPtr);
            }
            case irsdk_float: {
                const float* floatPtr = static_cast<const float*>(ptr);
                float value = *floatPtr;
                if (!std::isfinite(value)) return env.Null();
                return Napi::Number::New(env, static_cast<double>(value));
            }
            case irsdk_double: {
                const double* doublePtr = static_cast<const double*>(ptr);
                double value = *doublePtr;
                if (!std::isfinite(value)) return env.Null();
                return Napi::Number::New(env, value);
            }
            default:
                return env.Undefined();
        }
    }
    
    Napi::Value decodeVariable(Napi::Env env, const void* data, const irsdk_varHeader& varHeader) const {
        if (varHeader.offset < 0 || varHeader.count <= 0) {
            return env.Undefined();
        }
        
        const char* basePtr = static_cast<const char*>(data);
        const char* varPtr = basePtr + varHeader.offset;
        
        if (varHeader.count == 1) {
            return decodeSingleValue(env, varPtr, varHeader.type);
        } else {
            Napi::Array arr = Napi::Array::New(env, static_cast<size_t>(varHeader.count));
            int typeSize = getTypeSize(varHeader.type);
            
            if (typeSize <= 0) return env.Undefined();
            
            for (int i = 0; i < varHeader.count && i < IRSDK_MAX_STRING; i++) {
                const char* elementPtr = varPtr + (i * typeSize);
                arr.Set(static_cast<uint32_t>(i), decodeSingleValue(env, elementPtr, varHeader.type));
            }
            
            return arr;
        }
    }
    
public:
    IRacingReader() : lastSessionUpdate(-1), lastVariableOffset(-1) {}
    
    bool connect() {
        if (!memMap.openMemoryMap()) {
            return false;
        }
        
        cacheVariableHeaders();
        return true;
    }
    
    void disconnect() {
        memMap.cleanup();
        variableCache.clear();
        sessionYaml.clear();
        lastSessionUpdate = -1;
        lastVariableOffset = -1;
    }
    
    bool isConnected() const {
        return memMap.isDataValid();
    }
    
    void cacheVariableHeaders() {
        variableCache.clear();
        
        const irsdk_header* header = memMap.getHeader();
        if (!header || header->numVars <= 0) return;
        
        const char* dataStart = reinterpret_cast<const char*>(header);
        const irsdk_varHeader* varHeaders = reinterpret_cast<const irsdk_varHeader*>(
            dataStart + header->varHeaderOffset
        );
        
        for (int i = 0; i < header->numVars && i < 512; i++) {
            const irsdk_varHeader& vh = varHeaders[i];
            if (vh.name[0] != '\0') {
                std::string name(vh.name, strnlen(vh.name, IRSDK_MAX_STRING));
                variableCache[name] = vh;
            }
        }
        
        lastVariableOffset = header->varHeaderOffset;
    }
    
    Napi::Object getTelemetryFrame(Napi::Env env) {
        Napi::Object frame = Napi::Object::New(env);
        
        if (!isConnected()) {
            frame.Set("connected", Napi::Boolean::New(env, false));
            frame.Set("error", Napi::String::New(env, "Not connected to iRacing"));
            return frame;
        }
        
        const void* telemetryData = memMap.getFreshestData();
        if (!telemetryData) {
            frame.Set("connected", Napi::Boolean::New(env, true));
            frame.Set("error", Napi::String::New(env, "No telemetry data available"));
            return frame;
        }
        
        int currentTick = memMap.getCurrentTick();
        
        // Check if variables need to be re-cached
        const irsdk_header* header = memMap.getHeader();
        if (header && header->varHeaderOffset != lastVariableOffset) {
            cacheVariableHeaders();
        }
        
        frame.Set("connected", Napi::Boolean::New(env, true));
        frame.Set("tickCount", Napi::Number::New(env, currentTick));
        frame.Set("timestamp", Napi::Number::New(env, static_cast<double>(GetTickCount64())));
        frame.Set("variableCount", Napi::Number::New(env, static_cast<int>(variableCache.size())));
        
        // Create telemetry data object
        Napi::Object telemetry = Napi::Object::New(env);
        
        for (const auto& pair : variableCache) {
            const std::string& varName = pair.first;
            const irsdk_varHeader& varHeader = pair.second;
            
            try {
                Napi::Value value = decodeVariable(env, telemetryData, varHeader);
                if (!value.IsUndefined()) {
                    telemetry.Set(varName, value);
                }
            } catch (...) {
                // Skip problematic variables
                continue;
            }
        }
        
        frame.Set("telemetry", telemetry);
        return frame;
    }
    
    std::string getSessionInfo() {
        if (!isConnected()) return "";
        
        const irsdk_header* header = memMap.getHeader();
        if (!header) return "";
        
        if (header->sessionInfoUpdate != lastSessionUpdate) {
            sessionYaml = memMap.getSessionData();
            lastSessionUpdate = header->sessionInfoUpdate;
        }
        
        return sessionYaml;
    }
    
    Napi::Object getStatus(Napi::Env env) {
        Napi::Object status = Napi::Object::New(env);
        
        if (!isConnected()) {
            status.Set("connected", Napi::Boolean::New(env, false));
            status.Set("info", Napi::String::New(env, "Not connected to iRacing"));
            return status;
        }
        
        const irsdk_header* header = memMap.getHeader();
        if (!header) {
            status.Set("connected", Napi::Boolean::New(env, false));
            status.Set("info", Napi::String::New(env, "Invalid header"));
            return status;
        }
        
        status.Set("connected", Napi::Boolean::New(env, true));
        status.Set("info", Napi::String::New(env, memMap.getConnectionInfo()));
        status.Set("status", Napi::Number::New(env, header->status));
        
        // Decode the only defined status flag
        Napi::Object flags = Napi::Object::New(env);
        flags.Set("connected", Napi::Boolean::New(env, (header->status & irsdk_stConnected) != 0));
        status.Set("statusFlags", flags);
        
        status.Set("version", Napi::Number::New(env, header->ver));
        status.Set("tickRate", Napi::Number::New(env, header->tickRate));
        status.Set("sessionInfoUpdate", Napi::Number::New(env, header->sessionInfoUpdate));
        status.Set("sessionInfoLen", Napi::Number::New(env, header->sessionInfoLen));
        status.Set("variableCount", Napi::Number::New(env, header->numVars));
        status.Set("bufferCount", Napi::Number::New(env, header->numBuf));
        
        return status;
    }
};

// Global instance
static std::unique_ptr<IRacingReader> g_reader;

// JavaScript callable functions
Napi::Boolean Connect(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
    
    if (!g_reader) {
        g_reader = std::make_unique<IRacingReader>();
    }
    
    bool result = g_reader->connect();
    return Napi::Boolean::New(env, result);
}

Napi::Value Disconnect(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
    
    if (g_reader) {
        g_reader->disconnect();
    }
    
    return env.Undefined();
}

Napi::Boolean IsConnected(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
    
    if (!g_reader) {
        return Napi::Boolean::New(env, false);
    }
    
    return Napi::Boolean::New(env, g_reader->isConnected());
}

Napi::Object GetTelemetry(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
    
    if (!g_reader) {
        Napi::Object empty = Napi::Object::New(env);
        empty.Set("connected", Napi::Boolean::New(env, false));
        empty.Set("error", Napi::String::New(env, "Reader not initialized"));
        return empty;
    }
    
    return g_reader->getTelemetryFrame(env);
}

Napi::String GetSessionInfo(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
    
    if (!g_reader) {
        return Napi::String::New(env, "");
    }
    
    std::string sessionInfo = g_reader->getSessionInfo();
    return Napi::String::New(env, sessionInfo);
}

Napi::Object GetStatus(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
    
    if (!g_reader) {
        Napi::Object status = Napi::Object::New(env);
        status.Set("connected", Napi::Boolean::New(env, false));
        status.Set("error", Napi::String::New(env, "Reader not initialized"));
        return status;
    }
    
    return g_reader->getStatus(env);
}

} // namespace IRacingAddon

// Module initialization - outside namespace for NODE_API_MODULE compatibility
Napi::Object Init(Napi::Env env, Napi::Object exports) {
    exports.Set("connect", Napi::Function::New(env, IRacingAddon::Connect));
    exports.Set("disconnect", Napi::Function::New(env, IRacingAddon::Disconnect)); 
    exports.Set("isConnected", Napi::Function::New(env, IRacingAddon::IsConnected));
    exports.Set("getTelemetry", Napi::Function::New(env, IRacingAddon::GetTelemetry));
    exports.Set("getSessionInfo", Napi::Function::New(env, IRacingAddon::GetSessionInfo));
    exports.Set("getStatus", Napi::Function::New(env, IRacingAddon::GetStatus));
    
    return exports;
}

// Register the addon
NODE_API_MODULE(iracing_native, Init)
