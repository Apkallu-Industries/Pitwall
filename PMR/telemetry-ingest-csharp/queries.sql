-- ==========================================
-- DDRE Telemetry Analysis Queries
-- ==========================================

-- 1. Session Summary
-- See which sessions have been recorded, the track, and weather conditions.
SELECT 
    SessionId, 
    TrackName, 
    Weather, 
    NumParticipants, 
    MIN(Timestamp) as StartTime, 
    MAX(Timestamp) as EndTime,
    TIMESTAMPDIFF(MINUTE, MIN(Timestamp), MAX(Timestamp)) as DurationMinutes
FROM RaceInfo
GROUP BY SessionId
ORDER BY StartTime DESC;

-- 2. Lap Times per Driver
-- Get the best lap time recorded for each driver in a specific session.
-- Replace 'YOUR_SESSION_ID' with an actual SessionId from query #1.
SELECT 
    DriverName, 
    VehicleName, 
    MIN(LapTime) as BestLapTime, 
    MAX(Position) as WorstPos, 
    MIN(Position) as BestPos,
    COUNT(*) as DataPoints
FROM ParticipantRaceState
WHERE LapTime > 0 -- Filter out invalid/out-lap times
-- AND SessionId = 'YOUR_SESSION_ID' 
GROUP BY DriverName, VehicleName
ORDER BY BestLapTime ASC;

-- 3. Tyre Temperatures Over Time (Front Left)
-- Analyze how tyre surface temperatures evolve for a specific driver.
-- Useful for spotting overheating issues.
SELECT 
    Timestamp,
    DriverName,
    Speed,
    -- Extract first element of JSON array (Front Left usually)
    JSON_EXTRACT(TyreTemps, '$[0]') as FL_Temp,
    JSON_EXTRACT(TyreTemps, '$[1]') as FR_Temp,
    JSON_EXTRACT(TyreTemps, '$[2]') as RL_Temp,
    JSON_EXTRACT(TyreTemps, '$[3]') as RR_Temp
FROM ParticipantVehicleTelemetry
WHERE DriverName = 'DanyM' -- Replace with your driver name
ORDER BY Timestamp ASC
LIMIT 1000;

-- 4. Top Speed Analysis
-- Find the maximum speed reached by each driver.
SELECT 
    DriverName, 
    MAX(Speed) as TopSpeed_MPS, 
    MAX(Speed) * 3.6 as TopSpeed_KPH,
    MAX(RPM) as MaxRPM
FROM ParticipantVehicleTelemetry
GROUP BY DriverName
ORDER BY TopSpeed_KPH DESC;

-- 5. Gear Usage Distribution
-- See which gears are used most frequently (count of data points).
SELECT 
    Gear, 
    COUNT(*) as Ticks,
    AVG(Speed) * 3.6 as AvgSpeedKPH,
    AVG(RPM) as AvgRPM
FROM ParticipantVehicleTelemetry
WHERE DriverName = 'DanyM'
GROUP BY Gear
ORDER BY Gear ASC;

-- 6. Telemetry Health Check
-- Verify we are getting data from all three tables for the latest session.
SELECT 'RaceInfo' as TableName, COUNT(*) as Count FROM RaceInfo
UNION ALL
SELECT 'ParticipantRaceState', COUNT(*) FROM ParticipantRaceState
UNION ALL
SELECT 'ParticipantVehicleTelemetry', COUNT(*) FROM ParticipantVehicleTelemetry;

-- ==========================================
-- ACHIEVEMENT & PROGRESSION QUERIES
-- ==========================================

-- 7. Achievement: Consistency King
-- Calculate the standard deviation of lap times to measure driver consistency.
-- Lower std_dev means more consistent driving.
SELECT 
    DriverName,
    COUNT(DISTINCT CurrentLap) as LapsCompleted,
    AVG(LapTime) as AvgLapTime,
    STDDEV(LapTime) as ConsistencyScore
FROM ParticipantRaceState
WHERE LapTime > 0 
-- AND SessionId = 'YOUR_SESSION_ID'
GROUP BY DriverName
HAVING LapsCompleted >= 3
ORDER BY ConsistencyScore ASC;

-- 8. Achievement: Le Mans Gold Standard (GT3)
-- Check if laps meet Gold/Silver/Bronze standards.
-- Thresholds: Gold < 3:55 (235s), Silver < 4:00 (240s), Bronze < 4:05 (245s)
SELECT 
    DriverName,
    MIN(LapTime) as BestLap,
    CASE 
        WHEN MIN(LapTime) < 235.0 THEN 'GOLD'
        WHEN MIN(LapTime) < 240.0 THEN 'SILVER'
        WHEN MIN(LapTime) < 245.0 THEN 'BRONZE'
        ELSE 'PARTICIPATION'
    END as Medal
FROM ParticipantRaceState
WHERE (TrackName LIKE '%Le Mans%' OR TrackName LIKE '%Sarthe%')
AND LapTime > 0
GROUP BY DriverName
ORDER BY BestLap ASC;

-- 9. Achievement: GT3 Legend Progress
-- Track cumulative stats across all sessions.
SELECT 
    DriverName,
    COUNT(DISTINCT SessionId) as TotalSessions,
    COUNT(DISTINCT CONCAT(SessionId, '_', CurrentLap)) as TotalLaps,
    MAX(Speed) * 3.6 as LifetimeTopSpeedKPH
FROM ParticipantRaceState r
-- Join with telemetry for speed (simplified, assumes 1-to-1 correlation for max check)
LEFT JOIN ParticipantVehicleTelemetry t ON r.SessionId = t.SessionId AND r.DriverName = t.DriverName
GROUP BY DriverName;
