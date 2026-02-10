using WorldOfMotorRacingTelemetry.Helpers;

namespace WorldOfMotorRacingTelemetry.Models;

public class RaceInfo
{
    public const byte PacketType = 0;
    public const ushort PacketVersion = 1;

    public string Track { get; set; } = string.Empty;
    public string Layout { get; set; } = string.Empty;
    public string Season { get; set; } = string.Empty;
    public string Weather { get; set; } = string.Empty;
    public string Session { get; set; } = string.Empty;
    public string GameMode { get; set; } = string.Empty;
    public float LayoutLength { get; set; }
    public float Duration { get; set; }
    public float Overtime { get; set; }
    public float AmbientTemperature { get; set; }
    public float TrackTemperature { get; set; }
    public bool IsLaps { get; set; }
    public byte State { get; set; }
    public byte NumParticipants { get; set; }

    public static RaceInfo Parse(ByteReader reader)
    {
        // Type (1) and Version (2) are already consumed by the dispatcher
        
        return new RaceInfo
        {
            Track = reader.ReadString(),
            Layout = reader.ReadString(),
            Season = reader.ReadString(),
            Weather = reader.ReadString(),
            Session = reader.ReadString(),
            GameMode = reader.ReadString(),
            LayoutLength = reader.ReadFloat(),
            Duration = reader.ReadFloat(),
            Overtime = reader.ReadFloat(),
            AmbientTemperature = reader.ReadFloat(),
            TrackTemperature = reader.ReadFloat(),
            IsLaps = reader.ReadByte() != 0,
            State = reader.ReadByte(),
            NumParticipants = reader.ReadByte()
        };
    }
}
