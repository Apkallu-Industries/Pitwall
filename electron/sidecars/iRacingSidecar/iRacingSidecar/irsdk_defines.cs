using System;

namespace iRacingSidecar
{
    public enum irsdk_StatusField
    {
        irsdk_stDisconnected = 0,
        irsdk_stConnected = 1
    }

    public enum irsdk_VarType
    {
        irsdk_char = 0,
        irsdk_bool,
        irsdk_int,
        irsdk_bitField,
        irsdk_float,
        irsdk_double
    }

    public static class IRSDKHelper
    {
        public static int GetVarTypeBytes(irsdk_VarType type)
        {
            return type switch
            {
                irsdk_VarType.irsdk_char => 1,
                irsdk_VarType.irsdk_bool => 1,
                irsdk_VarType.irsdk_int => 4,
                irsdk_VarType.irsdk_bitField => 4,
                irsdk_VarType.irsdk_float => 4,
                irsdk_VarType.irsdk_double => 8,
                _ => throw new NotSupportedException()
            };
        }
    }
}
