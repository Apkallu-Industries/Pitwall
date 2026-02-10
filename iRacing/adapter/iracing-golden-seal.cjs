/**
 * 🏛️ iRacing Golden Seal Registry
 * 
 * The Canon of pinned variable offsets and their UI destinations.
 * "Defined in the chaos, pinned in the Cathedral."
 */

module.exports = {
    // 🏷️ 1. Core Vehicle Dynamics (Primary UI Gauges)
    VEHICLE_CORE: [
        { simVar: 'Speed', uiPin: 'core_speed', scale: 3.6, type: 'float' },
        { simVar: 'RPM', uiPin: 'core_rpm', scale: 1.0, type: 'float' },
        { simVar: 'Gear', uiPin: 'core_gear', scale: 1.0, type: 'int' },
        { simVar: 'Throttle', uiPin: 'input_throttle', scale: 100.0, type: 'float' },
        { simVar: 'Brake', uiPin: 'input_brake', scale: 100.0, type: 'float' },
        { simVar: 'Clutch', uiPin: 'input_clutch', scale: 100.0, type: 'float' },
        { simVar: 'SteeringWheelAngle', uiPin: 'input_steering', scale: 57.29, type: 'float' } // rad to deg
    ],

    // 🌊 2. Sacred Stream (Advanced Telemetry & Heatmaps)
    SACRED_STREAM: [
        { simVar: 'LatAccel', uiPin: 'g_lat', type: 'float' },
        { simVar: 'LongAccel', uiPin: 'g_long', type: 'float' },
        { simVar: 'VertAccel', uiPin: 'g_vert', type: 'float' },
        { simVar: 'LFtempCL', uiPin: 'tyre_temp_lf', type: 'float' },
        { simVar: 'RFtempCL', uiPin: 'tyre_temp_rf', type: 'float' },
        { simVar: 'LRtempCL', uiPin: 'tyre_temp_lr', type: 'float' },
        { simVar: 'RRtempCL', uiPin: 'tyre_temp_rr', type: 'float' },
        { simVar: 'FuelLevel', uiPin: 'fuel_liters', type: 'float' }
    ],

    // 🕰️ 3. Temporal Anchors (Timing & Laps)
    TEMPORAL: [
        { simVar: 'Lap', uiPin: 'anchor_lap', type: 'int' },
        { simVar: 'LapDistPct', uiPin: 'anchor_pct', type: 'float' },
        { simVar: 'LapCurrentLapTime', uiPin: 'time_current', type: 'float' },
        { simVar: 'LapBestLapTime', uiPin: 'time_best', type: 'float' },
        { simVar: 'LapLastLapTime', uiPin: 'time_last', type: 'float' },
        { simVar: 'LapDeltaToSessionBestLap', uiPin: 'time_delta', type: 'float' },
        { simVar: 'SessionTime', uiPin: 'time_sim', type: 'double' },
        // 🏁 Sector Timing (Raw)
        { simVar: 'Sector1Time', uiPin: 'sector_1', type: 'float' },
        { simVar: 'Sector2Time', uiPin: 'sector_2', type: 'float' },
        { simVar: 'Sector3Time', uiPin: 'sector_3', type: 'float' }
    ],

    // 🛡️ 4. State Guardians (Flags & Metadata)
    GUARDIANS: [
        { simVar: 'IsOnTrack', uiPin: 'state_on_track', type: 'bool' },
        { simVar: 'IsInPits', uiPin: 'state_in_pits', type: 'bool' },
        { simVar: 'IsReplay', uiPin: 'state_is_replay', type: 'bool' }
    ],

    // 🌧️ 5. Atmosphere (Environment)
    ENVIRONMENT: [
        { simVar: 'AirTemp', uiPin: 'env_air_temp', type: 'float' },
        { simVar: 'TrackTempCrew', uiPin: 'env_track_temp', type: 'float' },
        { simVar: 'RelativeHumidity', uiPin: 'env_humidity', type: 'float' },
        { simVar: 'WindVel', uiPin: 'env_wind_vel', type: 'float' },
        { simVar: 'WindDir', uiPin: 'env_wind_dir', type: 'float' },
        { simVar: 'Skies', uiPin: 'env_skies', type: 'int' } // 0=Clear, 1=Partly, etc
    ]
};
