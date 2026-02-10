CREATE TABLE IF NOT EXISTS RaceInfo (
    Id INT AUTO_INCREMENT PRIMARY KEY,
    SessionId VARCHAR(64),
    TrackName VARCHAR(128),
    Weather VARCHAR(64),
    NumParticipants INT,
    Timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS ParticipantRaceState (
    Id INT AUTO_INCREMENT PRIMARY KEY,
    SessionId VARCHAR(64),
    DriverName VARCHAR(128),
    VehicleName VARCHAR(128),
    Position INT,
    LapTime FLOAT,
    SectorTimes JSON,
    Timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS ParticipantVehicleTelemetry (
    Id BIGINT AUTO_INCREMENT PRIMARY KEY,
    SessionId VARCHAR(64),
    DriverName VARCHAR(128),
    RPM FLOAT,
    Speed FLOAT,
    Gear INT,
    TyreTemps JSON,
    BrakeTemps JSON,
    Inputs JSON,
    Timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
);
