using System;
using System.IO;
using System.IO.MemoryMappedFiles;
using System.Runtime.InteropServices;
using System.Text.Json;
using System.Threading;

namespace AccSidecar
{
    class Program
    {
        private static bool _isRunning = true;
        private static int _pollIntervalMs = 16;

        static void Main(string[] args)
        {
            if (args.Length > 0 && int.TryParse(args[0], out int interval))
            {
                _pollIntervalMs = interval;
            }

            Console.WriteLine($"[AccSidecar] Starting at {_pollIntervalMs}ms interval...");

            MemoryMappedFile? mmfPhysics = null;
            MemoryMappedFile? mmfGraphics = null;
            MemoryMappedFile? mmfStatic = null;

            MemoryMappedViewAccessor? accPhysics = null;
            MemoryMappedViewAccessor? accGraphics = null;
            MemoryMappedViewAccessor? accStatic = null;

            while (_isRunning)
            {
                try
                {
                    if (mmfPhysics == null) mmfPhysics = MemoryMappedFile.OpenExisting("Local\\acpmf_physics");
                    if (mmfGraphics == null) mmfGraphics = MemoryMappedFile.OpenExisting("Local\\acpmf_graphics");
                    if (mmfStatic == null) mmfStatic = MemoryMappedFile.OpenExisting("Local\\acpmf_static");

                    if (accPhysics == null) accPhysics = mmfPhysics.CreateViewAccessor();
                    if (accGraphics == null) accGraphics = mmfGraphics.CreateViewAccessor();
                    if (accStatic == null) accStatic = mmfStatic.CreateViewAccessor();

                    SPhysics physics;
                    SGraphics graphics;
                    SStatic stat;

                    accPhysics.Read(0, out physics);
                    accGraphics.Read(0, out graphics);
                    accStatic.Read(0, out stat);

                    var frame = new
                    {
                        packetId = physics.PacketId,
                        timestamp = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds(),
                        physics = physics,
                        graphics = graphics,
                        @static = stat
                    };

                    Console.WriteLine(JsonSerializer.Serialize(frame));
                }
                catch (FileNotFoundException)
                {
                    mmfPhysics = mmfGraphics = mmfStatic = null;
                    accPhysics = accGraphics = accStatic = null;
                    Thread.Sleep(1000);
                }
                catch (Exception ex)
                {
                    Console.Error.WriteLine($"[AccSidecar] Error: {ex.Message}");
                    Thread.Sleep(1000);
                }

                Thread.Sleep(_pollIntervalMs);
            }
        }
    }
}
