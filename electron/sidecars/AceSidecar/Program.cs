using System;
using System.IO;
using System.IO.MemoryMappedFiles;
using System.Runtime.InteropServices;
using System.Text.Json;
using System.Threading;

namespace AceSidecar
{
    class Program
    {
        private static bool _isRunning = true;
        private static int _pollIntervalMs = 16; // Default to ~60Hz

        static void Main(string[] args)
        {
            if (args.Length > 0 && int.TryParse(args[0], out int interval))
            {
                _pollIntervalMs = interval;
            }

            Console.WriteLine($"[AceSidecar] Starting at {_pollIntervalMs}ms interval...");

            MemoryMappedFile physicsMMF = null;
            MemoryMappedFile graphicsMMF = null;
            MemoryMappedFile staticInfoMMF = null;

            while (_isRunning)
            {
                try
                {
                    if (physicsMMF == null) physicsMMF = MemoryMappedFile.OpenExisting("Local\\acpmf_physics");
                    if (graphicsMMF == null) graphicsMMF = MemoryMappedFile.OpenExisting("Local\\acpmf_graphics");
                    if (staticInfoMMF == null) staticInfoMMF = MemoryMappedFile.OpenExisting("Local\\acpmf_static");

                    var physics = ReadStruct<SPhysics>(physicsMMF);
                    var graphics = ReadStruct<SGraphics>(graphicsMMF);
                    var staticInfo = ReadStruct<SStatic>(staticInfoMMF);

                    var frame = new
                    {
                        packetId = physics.PacketId,
                        timestamp = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds(),
                        physics,
                        graphics,
                        staticInfo
                    };

                    string json = JsonSerializer.Serialize(frame);
                    Console.WriteLine(json);
                }
                catch (FileNotFoundException)
                {
                    // Game not running yet, wait and retry
                    Thread.Sleep(1000);
                }
                catch (Exception ex)
                {
                    Console.Error.WriteLine($"[AceSidecar] Error: {ex.Message}");
                    Thread.Sleep(1000);
                }

                Thread.Sleep(_pollIntervalMs);
            }
        }

        private static T ReadStruct<T>(MemoryMappedFile mmf) where T : struct
        {
            using (var stream = mmf.CreateViewStream(0, Marshal.SizeOf(typeof(T)), MemoryMappedFileAccess.Read))
            using (var reader = new BinaryReader(stream))
            {
                byte[] bytes = reader.ReadBytes(Marshal.SizeOf(typeof(T)));
                GCHandle handle = GCHandle.Alloc(bytes, GCHandleType.Pinned);
                try
                {
                    return (T)Marshal.PtrToStructure(handle.AddrOfPinnedObject(), typeof(T));
                }
                finally
                {
                    handle.Free();
                }
            }
        }
    }
}
