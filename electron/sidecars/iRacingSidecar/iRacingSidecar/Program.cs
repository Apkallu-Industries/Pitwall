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

    [StructLayout(LayoutKind.Sequential)]
    public unsafe struct irsdk_varHeader
    {
        public int type;
        public int offset;
        public int count;
        public bool countAsTime;
        public fixed byte pad[3];
        public fixed byte name[32];
        public fixed byte desc[64];
        public fixed byte unit[32];
    }

    public static class StringHelpers
    {
        public static unsafe string FixedBytesToString(byte* buffer, int length)
        {
            int actualLen = 0;
            for (int i = 0; i < length; i++)
            {
                if (buffer[i] == 0) break;
                actualLen++;
            }
            if (actualLen == 0) return string.Empty;
            return Encoding.ASCII.GetString(buffer, actualLen);
        }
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
                        mmf = MemoryMappedFile.OpenExisting("Local\\IRSDKMemMapFileName");
                        accessor = mmf.CreateViewAccessor();
                    }

                    unsafe
                    {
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

                            // Parse variables
                            var signals = new Dictionary<string, object>();
                            
                            for (int i = 0; i < header.numVars; i++)
                            {
                                irsdk_varHeader vh;
                                accessor.Read(header.varHeaderOffset + (i * Marshal.SizeOf<irsdk_varHeader>()), out vh);

                                if (vh.count == 1)
                                {
                                    object val = GetValue(vh, data);
                                    if (val != null)
                                    {
                                        string name;
                                        fixed (byte* namePtr = vh.name)
                                        {
                                            name = StringHelpers.FixedBytesToString(namePtr, 32);
                                        }

                                        if (!string.IsNullOrEmpty(name))
                                        {
                                            signals[name] = val;
                                        }
                                    }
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

        private static unsafe object GetValue(irsdk_varHeader vh, byte[] data)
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
