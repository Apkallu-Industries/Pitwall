using System;
using System.Collections.Generic;
using System.IO;
using System.IO.MemoryMappedFiles;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.Json;
using System.Threading;

namespace iRacingSidecar
{
    [StructLayout(LayoutKind.Sequential)]
    public struct irsdk_varBuf
    {
        public int tickCount;
        public int bufOffset;
        [MarshalAs(UnmanagedType.ByValArray, SizeConst = 2)]
        public int[] pad;
    }

    [StructLayout(LayoutKind.Sequential)]
    public struct irsdk_header
    {
        public int ver;
        public int status;
        public int tickRate;
        public int sessionInfoUpdate;
        public int sessionInfoLen;
        public int sessionInfoOffset;
        public int numVars;
        public int varHeaderOffset;
        public int numBuf;
        public int bufLen;
        [MarshalAs(UnmanagedType.ByValArray, SizeConst = 2)]
        public int[] pad;
        [MarshalAs(UnmanagedType.ByValArray, SizeConst = 4)]
        public irsdk_varBuf[] varBuf;
    }

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Ansi)]
    public struct irsdk_varHeader
    {
        public int type;
        public int offset;
        public int count;
        public bool countAsTime;
        [MarshalAs(UnmanagedType.ByValArray, SizeConst = 3)]
        public byte[] pad;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)]
        public string name;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 64)]
        public string desc;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)]
        public string unit;
    }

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

            Console.WriteLine($"[iRacingSidecar] Starting at {_pollIntervalMs}ms interval...");

            MemoryMappedFile mmf = null;
            MemoryMappedViewAccessor accessor = null;

            while (_isRunning)
            {
                try
                {
                    if (mmf == null)
                    {
                        mmf = MemoryMappedFile.OpenExisting("Local\\irsdk_memMapFile");
                        accessor = mmf.CreateViewAccessor();
                    }

                    irsdk_header header;
                    accessor.Read(0, out header);

                    if (header.status == (int)irsdk_StatusField.irsdk_stConnected)
                    {
                        // Get the latest buffer
                        int latest = 0;
                        for (int i = 1; i < header.numBuf; i++)
                        {
                            if (header.varBuf[i].tickCount > header.varBuf[latest].tickCount)
                                latest = i;
                        }

                        byte[] data = new byte[header.bufLen];
                        accessor.ReadArray(header.varBuf[latest].bufOffset, data, 0, header.bufLen);

                        // Parse variables (optimally, we'd cache headers, but for now we'll do literal lookup for essentials)
                        var signals = new Dictionary<string, object>();
                        
                        // To be efficient, we scan headers once per session or periodically.
                        // For a sidecar, let's just grab the most important ones.
                        for (int i = 0; i < header.numVars; i++)
                        {
                            irsdk_varHeader vh;
                            accessor.Read(header.varHeaderOffset + (i * Marshal.SizeOf(typeof(irsdk_varHeader))), out vh);

                            if (vh.count == 1)
                            {
                                object val = GetValue(vh, data);
                                if (val != null) signals[vh.name] = val;
                            }
                        }

                        var frame = new
                        {
                            packetId = header.varBuf[latest].tickCount,
                            timestamp = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds(),
                            signals
                        };

                        Console.WriteLine(JsonSerializer.Serialize(frame));
                    }
                }
                catch (FileNotFoundException)
                {
                    mmf = null;
                    accessor = null;
                    Thread.Sleep(1000);
                }
                catch (Exception ex)
                {
                    Console.Error.WriteLine($"[iRacingSidecar] Error: {ex.Message}");
                    Thread.Sleep(1000);
                }

                Thread.Sleep(_pollIntervalMs);
            }
        }

        private static object GetValue(irsdk_varHeader vh, byte[] data)
        {
            try
            {
                switch ((irsdk_VarType)vh.type)
                {
                    case irsdk_VarType.irsdk_char: return (char)data[vh.offset];
                    case irsdk_VarType.irsdk_bool: return BitConverter.ToBoolean(data, vh.offset);
                    case irsdk_VarType.irsdk_int:
                    case irsdk_VarType.irsdk_bitField: return BitConverter.ToInt32(data, vh.offset);
                    case irsdk_VarType.irsdk_float: return BitConverter.ToSingle(data, vh.offset);
                    case irsdk_VarType.irsdk_double: return BitConverter.ToDouble(data, vh.offset);
                    default: return null;
                }
            }
            catch { return null; }
        }
    }
}
