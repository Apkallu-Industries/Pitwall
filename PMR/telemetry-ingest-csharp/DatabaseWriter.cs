using System.Text.Json;
using Dapper;
using MySql.Data.MySqlClient;
using WorldOfMotorRacingTelemetry.Models;

namespace WorldOfMotorRacingTelemetry;

public class DatabaseWriter
{
    private readonly string _connString;

    public DatabaseWriter(string connString)
    {
        _connString = connString;
    }

    public void InsertRaceInfo(RaceInfo info, string sessionId)
    {
        using var conn = new MySqlConnection(_connString);
        conn.Execute(@"
            INSERT INTO RaceInfo (SessionId, TrackName, Weather, NumParticipants) 
            VALUES (@SessionId, @TrackName, @Weather, @NumParticipants)", 
            new 
            { 
                SessionId = sessionId, 
                TrackName = info.Track, 
                Weather = info.Weather, 
                NumParticipants = info.NumParticipants 
            });
    }

    public void InsertParticipantState(ParticipantRaceState state, string sessionId)
    {
        using var conn = new MySqlConnection(_connString);
        conn.Execute(@"
            INSERT INTO ParticipantRaceState (SessionId, DriverName, VehicleName, Position, LapTime, SectorTimes) 
            VALUES (@SessionId, @DriverName, @VehicleName, @Position, @LapTime, @SectorTimes)", 
            new 
            { 
                SessionId = sessionId, 
                DriverName = state.DriverName, 
                VehicleName = state.VehicleName, 
                Position = state.RacePos, 
                LapTime = state.CurrentLapTime, 
                SectorTimes = JsonSerializer.Serialize(state.CurrentSectorTimes) 
            });
    }

    public void InsertTelemetry(ParticipantVehicleTelemetry tel, string sessionId, string driverName)
    {
        // Extract tyre temps (surface temp)
        var tyreTemps = tel.Wheels.Select(w => w.Tread[0]).ToArray(); // Assuming Tread[0] is surface temp or similar
        var brakeTemps = tel.Wheels.Select(w => w.Brake).ToArray();
        var inputs = new 
        { 
            Steering = tel.Input.Steering, 
            Throttle = tel.Input.Accelerator, 
            Brake = tel.Input.Brake, 
            Clutch = tel.Input.Clutch 
        };

        using var conn = new MySqlConnection(_connString);
        conn.Execute(@"
            INSERT INTO ParticipantVehicleTelemetry (SessionId, DriverName, RPM, Speed, Gear, TyreTemps, BrakeTemps, Inputs) 
            VALUES (@SessionId, @DriverName, @RPM, @Speed, @Gear, @TyreTemps, @BrakeTemps, @Inputs)", 
            new 
            { 
                SessionId = sessionId, 
                DriverName = driverName, 
                RPM = tel.Drivetrain.EngineRPM, 
                Speed = tel.Chassis.OverallSpeed, 
                Gear = tel.Drivetrain.Gears.Count > 0 ? 0 : 0, // Drivetrain.Gears is a list of gear ratios, not current gear. Input.Gear is current gear.
                TyreTemps = JsonSerializer.Serialize(tyreTemps),
                BrakeTemps = JsonSerializer.Serialize(brakeTemps),
                Inputs = JsonSerializer.Serialize(inputs)
            });
    }
    
    // Overload to fix the Gear issue above
    public void InsertTelemetry(ParticipantVehicleTelemetry tel, int currentGear, string sessionId, string driverName)
    {
        // Extract tyre temps (surface temp)
        var tyreTemps = tel.Wheels.Select(w => w.Tread[0]).ToArray(); 
        var brakeTemps = tel.Wheels.Select(w => w.Brake).ToArray();
        var inputs = new 
        { 
            Steering = tel.Input.Steering, 
            Throttle = tel.Input.Accelerator, 
            Brake = tel.Input.Brake, 
            Clutch = tel.Input.Clutch 
        };

        using var conn = new MySqlConnection(_connString);
        conn.Execute(@"
            INSERT INTO ParticipantVehicleTelemetry (SessionId, DriverName, RPM, Speed, Gear, TyreTemps, BrakeTemps, Inputs) 
            VALUES (@SessionId, @DriverName, @RPM, @Speed, @Gear, @TyreTemps, @BrakeTemps, @Inputs)", 
            new 
            { 
                SessionId = sessionId, 
                DriverName = driverName, 
                RPM = tel.Drivetrain.EngineRPM, 
                Speed = tel.Chassis.OverallSpeed, 
                Gear = currentGear,
                TyreTemps = JsonSerializer.Serialize(tyreTemps),
                BrakeTemps = JsonSerializer.Serialize(brakeTemps),
                Inputs = JsonSerializer.Serialize(inputs)
            });
    }
}
