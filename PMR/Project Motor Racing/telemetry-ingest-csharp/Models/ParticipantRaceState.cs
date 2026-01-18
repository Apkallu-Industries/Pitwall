using WorldOfMotorRacingTelemetry.Helpers;

namespace WorldOfMotorRacingTelemetry.Models;

public class ParticipantRaceState
{
    public const byte PacketType = 1;
    public const ushort PacketVersion = 1;

    public bool IsPlayer { get; set; }
    public int VehicleId { get; set; }
    public string VehicleName { get; set; } = string.Empty;
    public string DriverName { get; set; } = string.Empty;
    public string LiveryId { get; set; } = string.Empty;
    public string VehicleClass { get; set; } = string.Empty;
    public int RacePos { get; set; }
    public int CurrentLap { get; set; }
    public float CurrentLapTime { get; set; }
    public float BestLapTime { get; set; }
    public float LapProgress { get; set; }
    public int CurrentSector { get; set; }
    public List<float> CurrentSectorTimes { get; set; } = new();
    public List<float> BestSectorTimes { get; set; } = new();
    public bool InPits { get; set; }
    public bool SessionFinished { get; set; }
    public bool DQ { get; set; }
    public uint Flags { get; set; }

    public static ParticipantRaceState Parse(ByteReader reader)
    {
        var state = new ParticipantRaceState
        {
            IsPlayer = reader.ReadByte() != 0,
            VehicleId = reader.ReadInt32(),
            VehicleName = reader.ReadString(),
            DriverName = reader.ReadString(),
            LiveryId = reader.ReadString(),
            VehicleClass = reader.ReadString(),
            RacePos = reader.ReadInt32(),
            CurrentLap = reader.ReadInt32(),
            CurrentLapTime = reader.ReadFloat(),
            BestLapTime = reader.ReadFloat(),
            LapProgress = reader.ReadFloat(),
            CurrentSector = reader.ReadInt32(),
            CurrentSectorTimes = reader.ReadFloatList(),
            BestSectorTimes = reader.ReadFloatList(),
            InPits = reader.ReadByte() != 0,
            SessionFinished = reader.ReadByte() != 0,
            DQ = reader.ReadByte() != 0,
            Flags = reader.ReadUInt32()
        };

        // m_pVehComp is 0 bytes (not written), so nothing to skip
        
        return state;
    }
}
