# World of Motor Racing Telemetry Ingest

This tool captures UDP telemetry from *World of Motor Racing* (Project Motor Racing) and persists it to a MySQL database.

## Prerequisites

- .NET 8.0 SDK
- Docker Desktop (for the database)

## Quick Start

### 1. Start the Database

Spin up MySQL and Adminer using Docker Compose. This will automatically create the `ddre_telemetry` database and apply the `schema.sql`.

```powershell
docker-compose up -d
```

- **MySQL**: `localhost:3306` (User: `root`, Pass: `root`)
- **Adminer UI**: [http://localhost:8080](http://localhost:8080) (System: `MySQL`, Server: `mysql`, User: `root`, Pass: `root`, DB: `ddre_telemetry`)

### 2. Configure the Game

In *World of Motor Racing*:

- **Preferences** -> **Network**
- **UDP Telemetry**: Enabled
- **Host**: `224.0.0.150`
- **Port**: `7576`
- **Frequency**: `60Hz`

### 3. Run the Ingest App

The app defaults to connecting to the local Docker MySQL instance.

```powershell
dotnet run
```

You should see logs indicating that packets are being received and inserted.

## Configuration

You can override the database connection string using an environment variable:

```powershell
$env:MYSQL_CONNECTION_STRING="Server=my-server;Database=my_db;Uid=my_user;Pwd=my_pass;"
dotnet run
```

## Troubleshooting

- **No packets received?** Check your firewall settings to allow UDP traffic on port 7576.
- **Database connection failed?** Ensure the Docker container is running (`docker ps`) and port 3306 is not blocked or used by another service.
