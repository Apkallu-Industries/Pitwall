using WorldOfMotorRacingTelemetry.Helpers;

namespace WorldOfMotorRacingTelemetry.Models;

public class ParticipantVehicleTelemetry
{
    public const byte PacketType = 2;
    public const ushort PacketVersion = 2;

    public int VehicleId { get; set; }
    public List<WheelTelemetry> Wheels { get; set; } = new();
    public ChassisTelemetry Chassis { get; set; } = new();
    public DrivetrainTelemetry Drivetrain { get; set; } = new();
    public SuspensionTelemetry Suspension { get; set; } = new();
    public InputTelemetry Input { get; set; } = new();
    public SetupTelemetry Setup { get; set; } = new();
    public GeneralTelemetry General { get; set; } = new();
    public ConstantTelemetry Constant { get; set; } = new();

    public static ParticipantVehicleTelemetry Parse(ByteReader reader)
    {
        var telemetry = new ParticipantVehicleTelemetry();
        telemetry.VehicleId = reader.ReadInt32();
        
        // Wheels List
        var wheelCount = reader.ReadByte();
        for (int i = 0; i < wheelCount; i++)
        {
            telemetry.Wheels.Add(WheelTelemetry.Parse(reader));
        }

        telemetry.Chassis = ChassisTelemetry.Parse(reader);
        telemetry.Drivetrain = DrivetrainTelemetry.Parse(reader);
        telemetry.Suspension = SuspensionTelemetry.Parse(reader);
        telemetry.Input = InputTelemetry.Parse(reader);
        telemetry.Setup = SetupTelemetry.Parse(reader);
        telemetry.General = GeneralTelemetry.Parse(reader);
        telemetry.Constant = ConstantTelemetry.Parse(reader);

        return telemetry;
    }
}

public class WheelTelemetry
{
    public int ContactMaterialHash { get; set; }
    public float AngVel { get; set; }
    public float LinearSpeed { get; set; }
    public float[] SlideLS { get; set; } = new float[3];
    public float[] ForceLS { get; set; } = new float[3];
    public float[] MomentLS { get; set; } = new float[3];
    public float ContactRadius { get; set; }
    public float Pressure { get; set; }
    public float Inclination { get; set; }
    public float SlipRatio { get; set; }
    public float SlipAngle { get; set; }
    public float[] Tread { get; set; } = new float[3];
    public float Carcass { get; set; }
    public float InternalAir { get; set; }
    public float WellAir { get; set; }
    public float Rim { get; set; }
    public float Brake { get; set; }
    public float SpringStrain { get; set; }
    public float DamperVelocity { get; set; }
    public float HubTorque { get; set; }
    public float HubPower { get; set; }
    public float WheelTorque { get; set; }
    public float WheelPower { get; set; }

    public static WheelTelemetry Parse(ByteReader reader)
    {
        var w = new WheelTelemetry();
        w.ContactMaterialHash = reader.ReadInt32();
        w.AngVel = reader.ReadFloat();
        w.LinearSpeed = reader.ReadFloat();
        w.SlideLS = ReadVec3(reader);
        w.ForceLS = ReadVec3(reader);
        w.MomentLS = ReadVec3(reader);
        w.ContactRadius = reader.ReadFloat();
        w.Pressure = reader.ReadFloat();
        w.Inclination = reader.ReadFloat();
        w.SlipRatio = reader.ReadFloat();
        w.SlipAngle = reader.ReadFloat();
        w.Tread = ReadVec3(reader);
        w.Carcass = reader.ReadFloat();
        w.InternalAir = reader.ReadFloat();
        w.WellAir = reader.ReadFloat();
        w.Rim = reader.ReadFloat();
        w.Brake = reader.ReadFloat();
        w.SpringStrain = reader.ReadFloat();
        w.DamperVelocity = reader.ReadFloat();
        w.HubTorque = reader.ReadFloat();
        w.HubPower = reader.ReadFloat();
        w.WheelTorque = reader.ReadFloat();
        w.WheelPower = reader.ReadFloat();
        return w;
    }

    private static float[] ReadVec3(ByteReader reader)
    {
        return new[] { reader.ReadFloat(), reader.ReadFloat(), reader.ReadFloat() };
    }
}

public class ChassisTelemetry
{
    public float[] PosWS { get; set; } = new float[3];
    public float[] Quat { get; set; } = new float[4];
    public float[] AngularVelocityWS { get; set; } = new float[3];
    public float[] AngularVelocityLS { get; set; } = new float[3];
    public float[] VelocityWS { get; set; } = new float[3];
    public float[] VelocityLS { get; set; } = new float[3];
    public float[] AccelerationWS { get; set; } = new float[3];
    public float[] AccelerationLS { get; set; } = new float[3];
    public float OverallSpeed { get; set; }
    public float ForwardSpeed { get; set; }
    public float Sideslip { get; set; }

    public static ChassisTelemetry Parse(ByteReader reader)
    {
        var c = new ChassisTelemetry();
        c.PosWS = ReadVec3(reader);
        c.Quat = new[] { reader.ReadFloat(), reader.ReadFloat(), reader.ReadFloat(), reader.ReadFloat() };
        c.AngularVelocityWS = ReadVec3(reader);
        c.AngularVelocityLS = ReadVec3(reader);
        c.VelocityWS = ReadVec3(reader);
        c.VelocityLS = ReadVec3(reader);
        c.AccelerationWS = ReadVec3(reader);
        c.AccelerationLS = ReadVec3(reader);
        c.OverallSpeed = reader.ReadFloat();
        c.ForwardSpeed = reader.ReadFloat();
        c.Sideslip = reader.ReadFloat();
        return c;
    }

    private static float[] ReadVec3(ByteReader reader)
    {
        return new[] { reader.ReadFloat(), reader.ReadFloat(), reader.ReadFloat() };
    }
}

public class DrivetrainTelemetry
{
    public float EngineRPM { get; set; }
    public float EngineRevRatio { get; set; }
    public float EngineTorque { get; set; }
    public float EnginePower { get; set; }
    public float EngineLoad { get; set; }
    public float EngineTurboRPM { get; set; }
    public float EngineTurboBoostPressure { get; set; }
    public float FuelRemaining { get; set; }
    public float FuelUseRate { get; set; }
    public float EngineOilPressure { get; set; }
    public float EngineOilTemperature { get; set; }
    public float EngineCoolantTemperature { get; set; }
    public float ExhaustGasTemperature { get; set; }
    public float MotorRPM { get; set; }
    public float BatteryRemaining { get; set; }
    public float BatteryUseRate { get; set; }
    public float TransmissionRPM { get; set; }
    public float GearboxInputRPM { get; set; }
    public float GearboxOutputRPM { get; set; }
    public float GearboxTorque { get; set; }
    public float GearboxPower { get; set; }
    public float GearboxLoadIn { get; set; }
    public float GearboxLoadOut { get; set; }
    public float TimeSinceShift { get; set; }
    public float EstDrivenSpeed { get; set; }
    public float OutputTorque { get; set; }
    public float OutputPower { get; set; }
    public float OutputEfficiency { get; set; }
    public bool StarterActive { get; set; }
    public bool EngineRunning { get; set; }
    public bool EngineFanRunning { get; set; }
    public bool RevLimiterActive { get; set; }
    public bool TractionControlActive { get; set; }
    public bool SpeedLimiterEnabled { get; set; }
    public bool SpeedLimiterActive { get; set; }
    public List<GearTelemetry> Gears { get; set; } = new();

    public static DrivetrainTelemetry Parse(ByteReader reader)
    {
        var d = new DrivetrainTelemetry();
        d.EngineRPM = reader.ReadFloat();
        d.EngineRevRatio = reader.ReadFloat();
        d.EngineTorque = reader.ReadFloat();
        d.EnginePower = reader.ReadFloat();
        d.EngineLoad = reader.ReadFloat();
        d.EngineTurboRPM = reader.ReadFloat();
        d.EngineTurboBoostPressure = reader.ReadFloat();
        d.FuelRemaining = reader.ReadFloat();
        d.FuelUseRate = reader.ReadFloat();
        d.EngineOilPressure = reader.ReadFloat();
        d.EngineOilTemperature = reader.ReadFloat();
        d.EngineCoolantTemperature = reader.ReadFloat();
        d.ExhaustGasTemperature = reader.ReadFloat();
        d.MotorRPM = reader.ReadFloat();
        d.BatteryRemaining = reader.ReadFloat();
        d.BatteryUseRate = reader.ReadFloat();
        d.TransmissionRPM = reader.ReadFloat();
        d.GearboxInputRPM = reader.ReadFloat();
        d.GearboxOutputRPM = reader.ReadFloat();
        d.GearboxTorque = reader.ReadFloat();
        d.GearboxPower = reader.ReadFloat();
        d.GearboxLoadIn = reader.ReadFloat();
        d.GearboxLoadOut = reader.ReadFloat();
        d.TimeSinceShift = reader.ReadFloat();
        d.EstDrivenSpeed = reader.ReadFloat();
        d.OutputTorque = reader.ReadFloat();
        d.OutputPower = reader.ReadFloat();
        d.OutputEfficiency = reader.ReadFloat();
        d.StarterActive = reader.ReadByte() != 0;
        d.EngineRunning = reader.ReadByte() != 0;
        d.EngineFanRunning = reader.ReadByte() != 0;
        d.RevLimiterActive = reader.ReadByte() != 0;
        d.TractionControlActive = reader.ReadByte() != 0;
        d.SpeedLimiterEnabled = reader.ReadByte() != 0;
        d.SpeedLimiterActive = reader.ReadByte() != 0;

        var gearCount = reader.ReadByte();
        for (int i = 0; i < gearCount; i++)
        {
            d.Gears.Add(new GearTelemetry
            {
                UpshiftRPM = reader.ReadFloat(),
                DownshiftRPM = reader.ReadFloat()
            });
        }

        return d;
    }
}

public class GearTelemetry
{
    public float UpshiftRPM { get; set; }
    public float DownshiftRPM { get; set; }
}

public class SuspensionTelemetry
{
    public List<float> AvgLoads { get; set; } = new();
    public float LoadBias { get; set; }

    public static SuspensionTelemetry Parse(ByteReader reader)
    {
        return new SuspensionTelemetry
        {
            AvgLoads = reader.ReadFloatList(),
            LoadBias = reader.ReadFloat()
        };
    }
}

public class InputTelemetry
{
    public float Steering { get; set; }
    public float Accelerator { get; set; }
    public float Brake { get; set; }
    public float Clutch { get; set; }
    public float Handbrake { get; set; }
    public int Gear { get; set; }

    public static InputTelemetry Parse(ByteReader reader)
    {
        return new InputTelemetry
        {
            Steering = reader.ReadFloat(),
            Accelerator = reader.ReadFloat(),
            Brake = reader.ReadFloat(),
            Clutch = reader.ReadFloat(),
            Handbrake = reader.ReadFloat(),
            Gear = reader.ReadInt32()
        };
    }
}

public class SetupTelemetry
{
    public float BrakeBias { get; set; }
    public float FrontAntiRollStiffness { get; set; }
    public float RearAntiRollStiffness { get; set; }
    public float RegenLimit { get; set; }
    public float DeployLimit { get; set; }
    public byte AbsLevel { get; set; }
    public byte TcsLevel { get; set; }

    public static SetupTelemetry Parse(ByteReader reader)
    {
        return new SetupTelemetry
        {
            BrakeBias = reader.ReadFloat(),
            FrontAntiRollStiffness = reader.ReadFloat(),
            RearAntiRollStiffness = reader.ReadFloat(),
            RegenLimit = reader.ReadFloat(),
            DeployLimit = reader.ReadFloat(),
            AbsLevel = reader.ReadByte(),
            TcsLevel = reader.ReadByte()
        };
    }
}

public class GeneralTelemetry
{
    public float[] CenterOfGravity { get; set; } = new float[3];
    public float SteeringWheelAngle { get; set; }
    public float TotalMass { get; set; }
    public float DrivenWheelAngVel { get; set; }
    public float NonDrivenWheelAngVel { get; set; }
    public float EstRollingSpeed { get; set; }
    public float EstLinearSpeed { get; set; }
    public float TotalBrakeForce { get; set; }
    public bool AbsActive { get; set; }

    public static GeneralTelemetry Parse(ByteReader reader)
    {
        var g = new GeneralTelemetry();
        g.CenterOfGravity = new[] { reader.ReadFloat(), reader.ReadFloat(), reader.ReadFloat() };
        g.SteeringWheelAngle = reader.ReadFloat();
        g.TotalMass = reader.ReadFloat();
        g.DrivenWheelAngVel = reader.ReadFloat();
        g.NonDrivenWheelAngVel = reader.ReadFloat();
        g.EstRollingSpeed = reader.ReadFloat();
        g.EstLinearSpeed = reader.ReadFloat();
        g.TotalBrakeForce = reader.ReadFloat();
        g.AbsActive = reader.ReadByte() != 0;
        return g;
    }
}

public class ConstantTelemetry
{
    public float[] ChassisBBMin { get; set; } = new float[3];
    public float[] ChassisBBMax { get; set; } = new float[3];
    public float StarterIdleRPM { get; set; }
    public float EngineTorquePeakRPM { get; set; }
    public float EnginePowerPeakRPM { get; set; }
    public float EngineMaxRPM { get; set; }
    public float EngineMaxTorque { get; set; }
    public float EngineMaxPower { get; set; }
    public float EngineMaxBoost { get; set; }
    public float FuelCapacity { get; set; }
    public float BatteryCapacity { get; set; }
    public float TrackWidthFront { get; set; }
    public float TrackWidthRear { get; set; }
    public float Wheelbase { get; set; }
    public byte NumberOfWheels { get; set; }
    public byte NumberOfForwardGears { get; set; }
    public byte NumberOfReverseGears { get; set; }
    public bool IsHybrid { get; set; }

    public static ConstantTelemetry Parse(ByteReader reader)
    {
        var c = new ConstantTelemetry();
        c.ChassisBBMin = new[] { reader.ReadFloat(), reader.ReadFloat(), reader.ReadFloat() };
        c.ChassisBBMax = new[] { reader.ReadFloat(), reader.ReadFloat(), reader.ReadFloat() };
        c.StarterIdleRPM = reader.ReadFloat();
        c.EngineTorquePeakRPM = reader.ReadFloat();
        c.EnginePowerPeakRPM = reader.ReadFloat();
        c.EngineMaxRPM = reader.ReadFloat();
        c.EngineMaxTorque = reader.ReadFloat();
        c.EngineMaxPower = reader.ReadFloat();
        c.EngineMaxBoost = reader.ReadFloat();
        c.FuelCapacity = reader.ReadFloat();
        c.BatteryCapacity = reader.ReadFloat();
        c.TrackWidthFront = reader.ReadFloat();
        c.TrackWidthRear = reader.ReadFloat();
        c.Wheelbase = reader.ReadFloat();
        c.NumberOfWheels = reader.ReadByte();
        c.NumberOfForwardGears = reader.ReadByte();
        c.NumberOfReverseGears = reader.ReadByte();
        c.IsHybrid = reader.ReadByte() != 0;
        return c;
    }
}
