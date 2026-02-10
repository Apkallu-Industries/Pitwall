// LMU_DDRE_Plugin.cpp
// Le Mans Ultimate telemetry plugin for DDRE
// Streams telemetry via UDP JSON to localhost:3012

// CRITICAL: Define WIN32_LEAN_AND_MEAN and include WinSock2 BEFORE windows.h
#define WIN32_LEAN_AND_MEAN
#include <winsock2.h>
#include <ws2tcpip.h>
#include <windows.h>
#include <string>
#include <sstream>

#pragma comment(lib, "ws2_32.lib")

// LMU/rFactor2 plugin interface (you'll need to include the official headers)
// For now, this is a minimal skeleton showing the UDP streaming pattern

// UDP sender
static SOCKET udpSocket = INVALID_SOCKET;
static sockaddr_in udpAddr;
static bool udpInitialized = false;

// Initialize UDP socket
bool InitUDP(const char* host = "127.0.0.1", int port = 3012) {
    if (udpInitialized) return true;

    WSADATA wsaData;
    if (WSAStartup(MAKEWORD(2, 2), &wsaData) != 0) {
        return false;
    }

    udpSocket = socket(AF_INET, SOCK_DGRAM, IPPROTO_UDP);
    if (udpSocket == INVALID_SOCKET) {
        WSACleanup();
        return false;
    }

    memset(&udpAddr, 0, sizeof(udpAddr));
    udpAddr.sin_family = AF_INET;
    udpAddr.sin_port = htons(port);
    inet_pton(AF_INET, host, &udpAddr.sin_addr);

    udpInitialized = true;
    return true;
}

// Send JSON telemetry frame
void SendTelemetry(const std::string& json) {
    if (!udpInitialized || udpSocket == INVALID_SOCKET) return;

    sendto(udpSocket, json.c_str(), (int)json.length(), 0,
           (sockaddr*)&udpAddr, sizeof(udpAddr));
}

// Cleanup
void CleanupUDP() {
    if (udpSocket != INVALID_SOCKET) {
        closesocket(udpSocket);
        udpSocket = INVALID_SOCKET;
    }
    if (udpInitialized) {
        WSACleanup();
        udpInitialized = false;
    }
}

// Build JSON telemetry string
std::string BuildTelemetryJSON(
    double rpm, double speed, int gear,
    double throttle, double brake, double clutch, double steering,
    int lap, double lapTime, double lastLapTime, double bestLapTime,
    double sessionTime, double fuel, int position
) {
    std::ostringstream oss;
    oss << "{"
        << "\"type\":\"telemetry\","
        << "\"data\":{"
        << "\"rpm\":" << rpm << ","
        << "\"speedKmh\":" << speed << ","
        << "\"gear\":" << gear << ","
        << "\"throttle\":" << throttle << ","
        << "\"brake\":" << brake << ","
        << "\"clutch\":" << clutch << ","
        << "\"steering\":" << steering << ","
        << "\"lap\":" << lap << ","
        << "\"lapTime\":" << lapTime << ","
        << "\"lapLast\":" << lastLapTime << ","
        << "\"lapBest\":" << bestLapTime << ","
        << "\"sessionTime\":" << sessionTime << ","
        << "\"fuel\":" << fuel << ","
        << "\"position\":" << position
        << "}}";
    return oss.str();
}

// ============================================================================
// Plugin Interface (rFactor 2 / LMU Internals API)
// You need to implement these using the official InternalsPlugin.hpp
// ============================================================================

/*
Example implementation (requires official rF2 SDK headers):

#include "InternalsPlugin.hpp"

class DDREPlugin : public InternalsPluginV07 {
public:
    DDREPlugin() {
        InitUDP("127.0.0.1", 3012);
    }

    ~DDREPlugin() {
        CleanupUDP();
    }

    void Startup(long version) override {
        // Plugin initialization
    }

    void Shutdown() override {
        CleanupUDP();
    }

    void UpdateTelemetry(const TelemInfoV01& info) override {
        // Extract player telemetry
        const VehicleScoringInfoV01& player = info.mVehicles[0]; // Assuming index 0 is player

        std::string json = BuildTelemetryJSON(
            info.mEngineRPM,
            info.mSpeed * 3.6, // m/s to km/h
            info.mGear,
            info.mUnfilteredThrottle,
            info.mUnfilteredBrake,
            info.mUnfilteredClutch,
            info.mUnfilteredSteering,
            player.mTotalLaps,
            info.mLapStartET - player.mLapStartET,
            player.mLastLapTime,
            player.mBestLapTime,
            info.mCurrentET,
            info.mFuel,
            player.mPlace
        );

        SendTelemetry(json);
    }
};

// DLL export
extern "C" __declspec(dllexport) InternalsPluginV07* CreateInternalsPlugin() {
    return new DDREPlugin();
}

extern "C" __declspec(dllexport) void DestroyInternalsPlugin(InternalsPluginV07* plugin) {
    delete plugin;
}

*/

// ============================================================================
// DLL Entry Point
// ============================================================================

BOOL APIENTRY DllMain(HMODULE hModule, DWORD ul_reason_for_call, LPVOID lpReserved) {
    switch (ul_reason_for_call) {
    case DLL_PROCESS_ATTACH:
        DisableThreadLibraryCalls(hModule);
        break;
    case DLL_PROCESS_DETACH:
        CleanupUDP();
        break;
    }
    return TRUE;
}
