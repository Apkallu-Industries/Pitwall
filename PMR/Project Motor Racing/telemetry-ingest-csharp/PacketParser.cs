using WorldOfMotorRacingTelemetry.Helpers;
using WorldOfMotorRacingTelemetry.Models;

namespace WorldOfMotorRacingTelemetry;

public class PacketParser
{
    private readonly DatabaseWriter _dbWriter;
    private string _currentSessionId = "UNKNOWN_SESSION";
    private readonly Dictionary<int, string> _driverNames = new();

    public PacketParser(DatabaseWriter dbWriter)
    {
        _dbWriter = dbWriter;
    }

    public void Parse(byte[] buffer, int length)
    {
        if (length < 3) return; // Min header size

        var reader = new ByteReader(buffer);
        var packetType = reader.ReadByte();
        var packetVersion = reader.ReadUInt16();

        try
        {
            switch (packetType)
            {
                case RaceInfo.PacketType:
                    if (packetVersion != RaceInfo.PacketVersion)
                    {
                        Console.WriteLine($"[WARN] RaceInfo version mismatch. Expected {RaceInfo.PacketVersion}, got {packetVersion}");
                        return;
                    }
                    var raceInfo = RaceInfo.Parse(reader);
                    
                    // Update session ID if available
                    if (!string.IsNullOrEmpty(raceInfo.Session))
                    {
                        _currentSessionId = raceInfo.Session;
                    }
                    
                    Console.WriteLine($"[RaceInfo] Track: {raceInfo.Track}, Session: {raceInfo.Session}, State: {raceInfo.State}");
                    
                    try 
                    {
                        _dbWriter.InsertRaceInfo(raceInfo, _currentSessionId);
                    }
                    catch (Exception ex)
                    {
                        Console.WriteLine($"[DB ERROR] Failed to insert RaceInfo: {ex.Message}");
                    }
                    break;

                case ParticipantRaceState.PacketType:
                    if (packetVersion != ParticipantRaceState.PacketVersion)
                    {
                        Console.WriteLine($"[WARN] ParticipantRaceState version mismatch. Expected {ParticipantRaceState.PacketVersion}, got {packetVersion}");
                        return;
                    }
                    var raceState = ParticipantRaceState.Parse(reader);
                    
                    // Cache driver name for telemetry packets
                    if (!string.IsNullOrEmpty(raceState.DriverName))
                    {
                        _driverNames[raceState.VehicleId] = raceState.DriverName;
                    }

                    if (raceState.IsPlayer)
                    {
                        Console.WriteLine($"[RaceState] Player: {raceState.DriverName}, Pos: {raceState.RacePos}, Lap: {raceState.CurrentLap}");
                    }
                    
                    try
                    {
                        _dbWriter.InsertParticipantState(raceState, _currentSessionId);
                    }
                    catch (Exception ex)
                    {
                        Console.WriteLine($"[DB ERROR] Failed to insert ParticipantRaceState: {ex.Message}");
                    }
                    break;

                case ParticipantVehicleTelemetry.PacketType:
                    if (packetVersion != ParticipantVehicleTelemetry.PacketVersion)
                    {
                        Console.WriteLine($"[WARN] ParticipantVehicleTelemetry version mismatch. Expected {ParticipantVehicleTelemetry.PacketVersion}, got {packetVersion}");
                        return;
                    }
                    var telemetry = ParticipantVehicleTelemetry.Parse(reader);
                    
                    // Lookup driver name
                    var driverName = _driverNames.TryGetValue(telemetry.VehicleId, out var name) ? name : "Unknown";
                    
                    try
                    {
                        // Pass Input.Gear explicitly
                        _dbWriter.InsertTelemetry(telemetry, telemetry.Input.Gear, _currentSessionId, driverName);
                    }
                    catch (Exception ex)
                    {
                        // Reduce spam for high-frequency telemetry errors
                        // Console.WriteLine($"[DB ERROR] Failed to insert Telemetry: {ex.Message}");
                    }
                    break;

                case 3: // SessionStopped
                    Console.WriteLine("[SessionStopped]");
                    break;

                default:
                    Console.WriteLine($"[WARN] Unknown packet type: {packetType}");
                    break;
            }
        }
        catch (Exception ex)
        {
            Console.WriteLine($"[ERROR] Failed to parse packet type {packetType}: {ex.Message}");
        }
    }
}
