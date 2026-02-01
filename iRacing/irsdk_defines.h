/*
 * irsdk_defines.h
 *
 * Copyright (c) 2013 iRacing.com Motorsport Simulations, LLC.
 * All rights reserved.
 *
 * This file contains the definitions for the iRacing SDK shared memory interface.
 * It is used by the native addon to map the memory structure.
 * 
 * Source: https://github.com/meltingice/node-iracing/blob/master/lib/irsdk_defines.h
 */

#ifndef IRSDK_DEFINES_H
#define IRSDK_DEFINES_H

// Local refers to the session, not the computer
// The shared memory file is local to the session
#define IRSDK_DATAVALIDEVENTNAME "Local\\IRSDKDataValidEvent"
#define IRSDK_MEMMAPFILENAME     "Local\\IRSDKMemMapFileName"
#define IRSDK_BROADCASTMSGNAME   "IRSDK_BROADCASTMSG"

#define IRSDK_MAX_BUFS   4
#define IRSDK_MAX_STRING 32
#define IRSDK_MAX_DESC   64

// Define markers for unlimited session lap and time
#define IRSDK_UNLIMITED_LAPS 32767
#define IRSDK_UNLIMITED_TIME 604800.0f

// Latest version of our telemetry headers
#define IRSDK_VER 2

// Status field
enum irsdk_StatusField {
	irsdk_stConnected = 1
};

// Variable types
enum irsdk_VarType {
	// 1 byte
	irsdk_char = 0,
	irsdk_bool,

	// 4 bytes
	irsdk_int,
	irsdk_bitField,
	irsdk_float,

	// 8 bytes
	irsdk_double,

	// Count
	irsdk_ETCount
};

static const int irsdk_VarTypeBytes[irsdk_ETCount] = {
	1, // irsdk_char
	1, // irsdk_bool
	4, // irsdk_int
	4, // irsdk_bitField
	4, // irsdk_float
	8  // irsdk_double
};

// Header structure
struct irsdk_varHeader {
	int type;      // irsdk_VarType
	int offset;    // offset from start of buffer row
	int count;     // number of entries (array)
	int pad[1];    // (16 byte align)

	char name[IRSDK_MAX_STRING];
	char desc[IRSDK_MAX_DESC];
	char unit[IRSDK_MAX_STRING]; // e.g., "kg/m^2"
};

// Buffer descriptor
struct irsdk_varBuf {
	int tickCount; // used to detect changes in data
	int bufOffset; // offset from header
	int pad[2];    // (16 byte align)
};

// Message structure for broadcast messages
struct irsdk_header {
	int ver;         // this api header version
	int status;      // bitfield using irsdk_StatusField
	int tickRate;    // ticks per second (60 or 360 etc)

	// Session info, generated strings
	int sessionInfoUpdate; // incremented when session info changes
	int sessionInfoLen;    // Length in bytes of session info string
	int sessionInfoOffset; // Offset from start of memory map

	// State of data buffers
	int numVars;           // length of array pointed to by varHeaderOffset
	int varHeaderOffset;   // offset from start of memory map to varHeader array

	int numBuf;            // <= IRSDK_MAX_BUFS (3 for now)
	int bufLen;            // length in bytes for one line
	int pad1[2];           // (16 byte align)

	struct irsdk_varBuf varBuf[IRSDK_MAX_BUFS]; // buffers of data being written to
};

// Flags for Engine Warnings
enum irsdk_EngineWarnings {
    irsdk_waterTempWarning    = 0x01,
    irsdk_fuelPressureWarning = 0x02,
    irsdk_oilPressureWarning  = 0x04,
    irsdk_engineStalled       = 0x08,
    irsdk_pitSpeedLimiter     = 0x10,
    irsdk_revLimiterActive    = 0x20,
    irsdk_oilTempWarning      = 0x40,
};

// Flags for Session State
enum irsdk_SessionState {
    irsdk_StateInvalid     = 0,
    irsdk_StateGetInCar    = 1,
    irsdk_StateWarmup      = 2,
    irsdk_StateParadeLaps  = 3,
    irsdk_StateRacing      = 4,
    irsdk_StateCheckered   = 5,
    irsdk_StateCoolDown    = 6
};

// Camera State
enum irsdk_CameraState {
	irsdk_IsSessionScreen	= 0x0001, // the cinema static cameras
	irsdk_IsScenicActive	= 0x0002, // the scenic camera
	irsdk_CamToolActive		= 0x0004,
	irsdk_UIHidden			= 0x0008,
	irsdk_UseAutoShotSelection	= 0x0010,
	irsdk_UseTemporaryEdits		= 0x0020,
	irsdk_UseKeyAcceleration	= 0x0040,
	irsdk_UseKey10xAcceleration	= 0x0080,
	irsdk_UseMouseAimMode		= 0x0100
};

// Replay State Mode
enum irsdk_RpyStateMode {
	irsdk_RpyState_EraseTape = 0,
	irsdk_RpyState_Last
};

// Replay Search Mode
enum irsdk_RpySrchMode {
	irsdk_RpySrch_ToStart = 0,
	irsdk_RpySrch_ToEnd,
	irsdk_RpySrch_PrevSession,
	irsdk_RpySrch_NextSession,
	irsdk_RpySrch_PrevLap,
	irsdk_RpySrch_NextLap,
	irsdk_RpySrch_PrevFrame,
	irsdk_RpySrch_NextFrame,
	irsdk_RpySrch_PrevIncident,
	irsdk_RpySrch_NextIncident,
	irsdk_RpySrch_Last
};

// Replay Position Mode
enum irsdk_RpyPosMode {
	irsdk_RpyPos_Begin = 0,
	irsdk_RpyPos_Current,
	irsdk_RpyPos_End,
	irsdk_RpyPos_Last
};

// Camera Focus Mode
enum irsdk_csMode {
	irsdk_csFocusAtIncident = -3,
	irsdk_csFocusAtLeader   = -2,
	irsdk_csFocusAtExiting  = -1,
	irsdk_csFocusAtDriver   = 0
};

// Broadcast Message Types
enum irsdk_BroadcastMsg {
	irsdk_BroadcastCamSwitchPos = 0,
	irsdk_BroadcastCamSwitchNum,
	irsdk_BroadcastCamSetState,
	irsdk_BroadcastReplaySetPlaySpeed,
	irsdk_BroadcastReplaySetPlayPosition,
	irsdk_BroadcastReplaySearch,
	irsdk_BroadcastReplaySetState,
	irsdk_BroadcastReloadTextures,
	irsdk_BroadcastChatComand,
	irsdk_BroadcastPitCommand,
	irsdk_BroadcastTelemCommand,
	irsdk_BroadcastLast
};

#endif // IRSDK_DEFINES_H
