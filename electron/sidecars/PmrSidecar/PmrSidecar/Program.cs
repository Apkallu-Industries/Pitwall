using System;
using System.Collections.Generic;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Text.Json;
using System.Threading;

namespace PmrSidecar
{
    class Program
    {
        private static int _port = 7573;
        private static bool _isRunning = true;

        static void Main(string[] args)
        {
            if (args.Length > 0 && int.TryParse(args[0], out int port))
            {
                _port = port;
            }

            Console.WriteLine($"[PmrSidecar] Starting UDP listener on port {_port}...");

            using (UdpClient udpClient = new UdpClient(_port))
            {
                IPEndPoint remoteEndPoint = new IPEndPoint(IPAddress.Any, 0);

                while (_isRunning)
                {
                    try
                    {
                        byte[] data = udpClient.Receive(ref remoteEndPoint);
                        if (data.Length > 0)
                        {
                            ProcessPacket(data);
                        }
                    }
                    catch (Exception ex)
                    {
                        Console.Error.WriteLine($"[PmrSidecar] Error: {ex.Message}");
                        Thread.Sleep(100);
                    }
                }
            }
        }

        private static void ProcessPacket(byte[] data)
        {
            using (MemoryStream ms = new MemoryStream(data))
            using (BinaryReader br = new BinaryReader(ms))
            {
                byte type = br.ReadByte();
                ushort version = br.ReadUInt16();

                object? packet = type switch
                {
                    0 => DecodeRaceInfo(br, version),
                    1 => DecodeParticipantState(br, version),
                    2 => DecodeTelemetry(br, version),
                    _ => null
                };

                if (packet != null)
                {
                    var envelope = new
                    {
                        type = type,
                        version = version,
                        timestamp = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds(),
                        data = packet
                    };
                    Console.WriteLine(JsonSerializer.Serialize(envelope));
                }
            }
        }

        private static string ReadDynStr(BinaryReader br)
        {
            byte len = br.ReadByte();
            if (len == 0) return "";
            byte[] bytes = br.ReadBytes(len);
            return Encoding.UTF8.GetString(bytes).TrimEnd('\0');
        }

        private static List<float> ReadFloatList(BinaryReader br)
        {
            byte len = br.ReadByte();
            List<float> list = new List<float>();
            for (int i = 0; i < len; i++) list.Add(br.ReadSingle());
            return list;
        }

        private static object DecodeRaceInfo(BinaryReader br, ushort version)
        {
            return new
            {
                track = ReadDynStr(br),
                layout = ReadDynStr(br),
                season = ReadDynStr(br),
                weather = ReadDynStr(br),
                session = ReadDynStr(br),
                gameMode = ReadDynStr(br),
                layoutLength = br.ReadSingle(),
                duration = br.ReadSingle(),
                overtime = br.ReadSingle(),
                ambientTemp = br.ReadSingle(),
                trackTemp = br.ReadSingle(),
                sessionTimeElapsed = version > 1 ? br.ReadSingle() : 0,
                trackGrip = version > 1 ? br.ReadSingle() : 0,
                isLaps = br.ReadByte() == 1,
                numParticipants = br.ReadByte()
            };
        }

        private static object DecodeParticipantState(BinaryReader br, ushort version)
        {
            return new
            {
                isPlayer = br.ReadByte() == 1,
                vehicleId = br.ReadInt32(),
                vehicleName = ReadDynStr(br),
                driverName = ReadDynStr(br),
                liveryId = ReadDynStr(br),
                vehicleClass = ReadDynStr(br),
                racePos = br.ReadInt32(),
                currentLap = br.ReadInt32(),
                currentLapTime = br.ReadSingle(),
                bestLapTime = br.ReadSingle(),
                lapProgress = br.ReadSingle(),
                currentSector = br.ReadInt32(),
                currentSectorTimes = ReadFloatList(br),
                bestSectorTimes = ReadFloatList(br),
                lastLapTime = version > 1 ? br.ReadSingle() : 0,
                lastSectorTimes = version > 1 ? ReadFloatList(br) : new List<float>(),
                inPits = br.ReadByte() == 1,
                sessionFinished = br.ReadByte() == 1,
                dq = br.ReadInt32() == 1,
                flags = br.ReadByte(),
                lapValid = version > 1 ? br.ReadByte() == 1 : true,
                tyreCompoundFront = version > 1 ? ReadDynStr(br) : "",
                tyreCompoundRear = version > 1 ? ReadDynStr(br) : "",
                damage = new {
                    aero = version > 1 ? br.ReadSingle() : 0,
                    suspension = version > 1 ? br.ReadSingle() : 0,
                    engine = version > 1 ? br.ReadSingle() : 0
                }
            };
        }

        private static object DecodeTelemetry(BinaryReader br, ushort version)
        {
            var vehicleId = br.ReadInt32();
            var wheelCount = br.ReadByte();
            var wheels = new List<object>();
            for (int i = 0; i < wheelCount; i++)
            {
                wheels.Add(new {
                    materialHash = br.ReadInt32(),
                    angularVel = br.ReadSingle(),
                    linearSpeed = br.ReadSingle(),
                    slipRatio = br.ReadSingle(),
                    slipAngle = br.ReadSingle(),
                    pressure = br.ReadSingle(),
                    tempTread = new { x = br.ReadSingle(), y = br.ReadSingle(), z = br.ReadSingle() }, // Simplify
                    brakeTemp = br.ReadSingle()
                    // Skipping the rest of the 124 byte wheel struct for brevity in base sidecar
                });
                br.BaseStream.Seek(124 - 4 - 4 - 4 - 4 - 4 - 4 - 12 - 4, SeekOrigin.Current); 
            }

            return new
            {
                vehicleId,
                wheels
            };
        }
    }
}
