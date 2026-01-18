using System.Collections.Concurrent;
using System.Net;
using System.Net.WebSockets;
using System.Text.Json;
using System.Text;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using SVappsLAB.iRacingTelemetrySDK;

// Define the telemetry variables we want strongly typed via source generator
[RequiredTelemetryVars([
    TelemetryVar.Speed,
    TelemetryVar.RPM,
    TelemetryVar.Gear,
    TelemetryVar.Throttle,
    TelemetryVar.Brake,
    TelemetryVar.Clutch,
    TelemetryVar.SteeringWheelAngle,
    TelemetryVar.LatAccel,
    TelemetryVar.LongAccel,
    TelemetryVar.VertAccel,
    TelemetryVar.LFwheelSpin,
    TelemetryVar.RFwheelSpin,
    TelemetryVar.LRwheelSpin,
    TelemetryVar.RRwheelSpin,
    TelemetryVar.LFshockDefl,
    TelemetryVar.RFshockDefl,
    TelemetryVar.LRshockDefl,
    TelemetryVar.RRshockDefl,
    TelemetryVar.LFtempCL,
    TelemetryVar.RFtempCL,
    TelemetryVar.LRtempCL,
    TelemetryVar.RRtempCL,
    TelemetryVar.FuelLevel,
    TelemetryVar.WaterTemp,
    TelemetryVar.OilTemp,
    TelemetryVar.IsOnTrackCar,
    TelemetryVar.Lap,
    TelemetryVar.LapDistPct,
    TelemetryVar.LapCurrentLapTime,
    TelemetryVar.LapBestLapTime,
    TelemetryVar.SessionTime,
])]
public partial class Program
{
    internal static readonly JsonSerializerOptions Json = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        DefaultIgnoreCondition = System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull,
        WriteIndented = false,
    };

    public static async Task Main(string[] args)
    {
        var exit = await RunAsync(args);
        Environment.Exit(exit);
    }

    private static async Task<int> RunAsync(string[] args)
    {
        if (!SdkPresent())
        {
            Console.Error.WriteLine("[iracing-sidecar] SDK not detected (iRSDK64.dll missing).");
            return 42; // sentinel understood by Electron proxy/UI
        }

        int wsPort = GetPort("IRACING_WS_PORT", 3001);
        int httpPort = GetPort("IRACING_HTTP_PORT", wsPort);

        var builder = WebApplication.CreateSlimBuilder(args);
        builder.Logging.ClearProviders();
        builder.Logging.AddSimpleConsole(o =>
        {
            o.TimestampFormat = "HH:mm:ss ";
            o.SingleLine = true;
        });

        builder.WebHost.ConfigureKestrel(options =>
        {
            options.Listen(IPAddress.Any, httpPort);
            if (wsPort != httpPort)
            {
                options.Listen(IPAddress.Any, wsPort);
            }
        });

        builder.Services.AddSingleton(new SidecarConfig(wsPort, httpPort));
        builder.Services.AddSingleton<TelemetryState>();
        builder.Services.AddSingleton<WebSocketHub>();
        builder.Services.AddHostedService<TelemetryWorker>();

        var app = builder.Build();

        app.UseWebSockets(new WebSocketOptions { KeepAliveInterval = TimeSpan.FromSeconds(20) });

        // Accept WebSocket connections at /ws and root
        app.Use(async (ctx, next) =>
        {
            if (ctx.WebSockets.IsWebSocketRequest && (ctx.Request.Path == "/" || ctx.Request.Path == "/ws"))
            {
                var hub = ctx.RequestServices.GetRequiredService<WebSocketHub>();
                using var socket = await ctx.WebSockets.AcceptWebSocketAsync();
                await hub.AddClient(socket, ctx.RequestAborted);
                return;
            }

            await next();
        });

        // Health/status endpoints
        app.MapGet("/api/iracing/status", (TelemetryState state, SidecarConfig cfg) =>
        {
            var now = DateTimeOffset.UtcNow;
            double? freshness = state.LastTelemetryUtc.HasValue
                ? (double?)Math.Max(0, (now - state.LastTelemetryUtc.Value).TotalMilliseconds)
                : null;

            return Results.Json(new
            {
                sdkDetected = state.SdkDetected,
                connected = state.Connected,
                lastTelemetryUtc = state.LastTelemetryUtc,
                freshnessMs = freshness,
                sessionSeen = state.LastSessionSummary is not null,
                vars = state.LastVarSet,
                ports = new { ws = cfg.WsPort, http = cfg.HttpPort },
            }, Json);
        });

        app.MapGet("/api/iracing/session", (TelemetryState state) =>
        {
            return Results.Json(state.LastSessionSummary ?? new { message = "no session yet" }, Json);
        });

        app.MapGet("/api/iracing/vars", (TelemetryState state) => Results.Json(state.LastVarSet, Json));

        // Root responds with a friendly descriptor for manual probes
        app.MapGet("/", (SidecarConfig cfg) => Results.Json(new
        {
            name = "iracing-sidecar",
            ws = $"ws://localhost:{cfg.WsPort}",
            http = $"http://localhost:{cfg.HttpPort}",
            status = "/api/iracing/status",
            session = "/api/iracing/session",
        }, Json));

    Console.WriteLine($"[iracing-sidecar] WS at ws://localhost:{wsPort} | HTTP at http://localhost:{httpPort}");
        await app.RunAsync();
        return Environment.ExitCode;
    }

    private static bool SdkPresent()
    {
        // Optional: point directly at a DLL file
        var dllOverride = Environment.GetEnvironmentVariable("IRACING_SDK_DLL");
        if (!string.IsNullOrWhiteSpace(dllOverride) && File.Exists(dllOverride)) return true;

        var candidates = new List<string>();

        var envDir = Environment.GetEnvironmentVariable("IRACING_SDK_DIR");
        if (!string.IsNullOrWhiteSpace(envDir)) candidates.Add(envDir);

        candidates.Add(@"C:\\Program Files (x86)\\iRacing");
        candidates.Add(@"D:\\iRacing");

        var dllNames = new[] { "iRSDK64.dll", "IRDSDK.dll" };

        foreach (var dir in candidates)
        {
            if (string.IsNullOrWhiteSpace(dir)) continue;
            foreach (var name in dllNames)
            {
                var dllPath = Path.Combine(dir, name);
                if (Directory.Exists(dir) && File.Exists(dllPath)) return true;
            }
        }

        return false;
    }

    private static int GetPort(string key, int fallback)
    {
        var raw = Environment.GetEnvironmentVariable(key);
        return int.TryParse(raw, out var v) ? v : fallback;
    }
}

internal sealed record SidecarConfig(int WsPort, int HttpPort, int UdpBridgePort = 9992);

internal sealed class TelemetryWorker : BackgroundService
{
    private readonly ILogger<TelemetryWorker> _logger;
    private readonly TelemetryState _state;
    private readonly WebSocketHub _hub;
    private readonly SidecarConfig _config;
    private readonly System.Net.Sockets.UdpClient _udpClient;
    private readonly IPEndPoint _udpEndpoint;

    public TelemetryWorker(ILogger<TelemetryWorker> logger, TelemetryState state, WebSocketHub hub, SidecarConfig config)
    {
        _logger = logger;
        _state = state;
        _hub = hub;
        _config = config;
        _udpClient = new System.Net.Sockets.UdpClient();
        _udpEndpoint = new IPEndPoint(IPAddress.Loopback, config.UdpBridgePort);
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        try
        {
            using var loggerFactory = LoggerFactory.Create(b =>
            {
                b.AddSimpleConsole(o =>
                {
                    o.TimestampFormat = "HH:mm:ss ";
                    o.SingleLine = true;
                });
            });
            var sdkLogger = loggerFactory.CreateLogger("iRacingSDK");

            await using var client = TelemetryClient<TelemetryData>.Create(sdkLogger);
            _state.MarkSdkDetected();

            using var linkedCts = CancellationTokenSource.CreateLinkedTokenSource(stoppingToken);
            var linked = linkedCts.Token;

            var telemetryTask = Task.Run(async () =>
            {
                await foreach (var data in client.TelemetryData.WithCancellation(linked))
                {
                    _state.MarkTelemetry(data);
                    
                    // 1. Broadcast to WebSockets
                    await _hub.BroadcastTelemetry(data, linked);

                    // 2. Broadcast to UDP Bridge (for MoTeC/AXIS)
                    await BroadcastUdp(data, linked);
                }
            }, linked);

            var sessionTask = Task.Run(async () =>
            {
                await foreach (var session in client.SessionData.WithCancellation(linked))
                {
                    _state.MarkSession(session);
                    await _hub.BroadcastSession(session, linked);
                }
            }, linked);

            var monitorTask = client.Monitor(linked);
            var first = await Task.WhenAny(monitorTask, telemetryTask, sessionTask);

            if (first == monitorTask)
            {
                _logger.LogWarning("SDK monitor completed; stopping sidecar.");
            }

            linkedCts.Cancel();
            await Task.WhenAll(telemetryTask.ContinueWith(_ => { }), sessionTask.ContinueWith(_ => { }));
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Telemetry worker failed");
            Environment.ExitCode = 1;
        }
    }

    private async Task BroadcastUdp(TelemetryData data, CancellationToken token)
    {
        try
        {
            var payload = new
            {
                type = "telemetry",
                data = new
                {
                    speed = data.Speed,
                    rpm = data.RPM,
                    gear = data.Gear,
                    throttle = data.Throttle,
                    brake = data.Brake,
                    clutch = data.Clutch,
                    steering = data.SteeringWheelAngle,
                    latAccel = data.LatAccel,
                    longAccel = data.LongAccel,
                    vertAccel = data.VertAccel,
                    lfWheelSpin = data.LFwheelSpin,
                    rfWheelSpin = data.RFwheelSpin,
                    lrWheelSpin = data.LRwheelSpin,
                    rrWheelSpin = data.RRwheelSpin,
                    lfShockDefl = data.LFshockDefl,
                    rfShockDefl = data.RFshockDefl,
                    lrShockDefl = data.LRshockDefl,
                    rrShockDefl = data.RRshockDefl,
                    lfTempCL = data.LFtempCL,
                    rfTempCL = data.RFtempCL,
                    lrTempCL = data.LRtempCL,
                    rrTempCL = data.RRtempCL,
                    fuelLevel = data.FuelLevel,
                    waterTemp = data.WaterTemp,
                    oilTemp = data.OilTemp,
                    isOnTrack = data.IsOnTrackCar,
                    lap = data.Lap,
                    lapDistPct = data.LapDistPct,
                    lapCurrent = data.LapCurrentLapTime,
                    lapBest = data.LapBestLapTime,
                    sessionTime = data.SessionTime,
                    time = DateTimeOffset.UtcNow,
                }
            };

            var json = JsonSerializer.Serialize(payload, Program.Json);
            var bytes = Encoding.UTF8.GetBytes(json);
            await _udpClient.SendAsync(bytes, bytes.Length, _udpEndpoint);
        }
        catch
        {
            // Ignore UDP errors to prevent worker crash
        }
    }
}

internal sealed class TelemetryState
{
    public bool SdkDetected { get; private set; }
    public bool Connected { get; private set; }
    public DateTimeOffset? LastTelemetryUtc { get; private set; }
    public object? LastSessionSummary { get; private set; }
    public string[] LastVarSet { get; private set; } = Array.Empty<string>();

    public void MarkSdkDetected() => SdkDetected = true;

    public void MarkTelemetry(TelemetryData data)
    {
        Connected = true;
        LastTelemetryUtc = DateTimeOffset.UtcNow;
        if (LastVarSet.Length == 0)
        {
            LastVarSet = typeof(TelemetryData).GetProperties().Select(p => p.Name).ToArray();
        }
    }

    public void MarkSession(TelemetrySessionInfo session)
    {
        LastSessionSummary = new
        {
            Track = session.WeekendInfo?.TrackDisplayName ?? session.WeekendInfo?.TrackName,
            EventType = session.WeekendInfo?.EventType,
            DriverCount = session.DriverInfo?.Drivers?.Count,
        };
    }
}

internal sealed class WebSocketHub
{
    private readonly ConcurrentDictionary<Guid, WebSocket> _clients = new();
    private readonly TelemetryState _state;

    public WebSocketHub(TelemetryState state)
    {
        _state = state;
    }

    public async Task AddClient(WebSocket socket, CancellationToken token)
    {
        var id = Guid.NewGuid();
        _clients[id] = socket;

        await SendSafe(socket, new { type = "hello", data = new { name = "iracing-sidecar", version = 1 } }, token);

        // Keep-alive read loop; we don't need inbound messages today.
        var buffer = new byte[1024];
        while (!token.IsCancellationRequested && socket.State == WebSocketState.Open)
        {
            var result = await socket.ReceiveAsync(buffer, token);
            if (result.MessageType == WebSocketMessageType.Close)
            {
                break;
            }
        }

        _clients.TryRemove(id, out _);
        try { await socket.CloseAsync(WebSocketCloseStatus.NormalClosure, "bye", CancellationToken.None); } catch { /* ignore */ }
    }

    public Task BroadcastTelemetry(TelemetryData data, CancellationToken token)
    {
        var frame = new
        {
            type = "telemetry",
            data = new
            {
                speed = data.Speed,
                rpm = data.RPM,
                gear = data.Gear,
                throttle = data.Throttle,
                brake = data.Brake,
                clutch = data.Clutch,
                steering = data.SteeringWheelAngle,
                latAccel = data.LatAccel,
                longAccel = data.LongAccel,
                vertAccel = data.VertAccel,
                lfWheelSpin = data.LFwheelSpin,
                rfWheelSpin = data.RFwheelSpin,
                lrWheelSpin = data.LRwheelSpin,
                rrWheelSpin = data.RRwheelSpin,
                lfShockDefl = data.LFshockDefl,
                rfShockDefl = data.RFshockDefl,
                lrShockDefl = data.LRshockDefl,
                rrShockDefl = data.RRshockDefl,
                lfTempCL = data.LFtempCL,
                rfTempCL = data.RFtempCL,
                lrTempCL = data.LRtempCL,
                rrTempCL = data.RRtempCL,
                fuelLevel = data.FuelLevel,
                waterTemp = data.WaterTemp,
                oilTemp = data.OilTemp,
                isOnTrack = data.IsOnTrackCar,
                lap = data.Lap,
                lapDistPct = data.LapDistPct,
                lapCurrent = data.LapCurrentLapTime,
                lapBest = data.LapBestLapTime,
                sessionTime = data.SessionTime,
                time = DateTimeOffset.UtcNow,
            }
        };

        return Broadcast(frame, token);
    }

    public Task BroadcastSession(TelemetrySessionInfo session, CancellationToken token)
    {
        var payload = new
        {
            type = "sessionInfo",
            data = new
            {
                track = session.WeekendInfo?.TrackDisplayName ?? session.WeekendInfo?.TrackName,
                eventType = session.WeekendInfo?.EventType,
                driverCount = session.DriverInfo?.Drivers?.Count,
            }
        };

        return Broadcast(payload, token);
    }

    private async Task Broadcast(object payload, CancellationToken token)
    {
        var json = JsonSerializer.Serialize(payload, Program.Json);
        var bytes = Encoding.UTF8.GetBytes(json);
        var dead = new List<Guid>();

        foreach (var kv in _clients)
        {
            var ws = kv.Value;
            if (ws.State != WebSocketState.Open)
            {
                dead.Add(kv.Key);
                continue;
            }

            try
            {
                await ws.SendAsync(bytes, WebSocketMessageType.Text, true, token);
            }
            catch
            {
                dead.Add(kv.Key);
            }
        }

        foreach (var id in dead)
        {
            _clients.TryRemove(id, out _);
        }
    }

    private static Task SendSafe(WebSocket ws, object payload, CancellationToken token)
    {
        try
        {
            var json = JsonSerializer.Serialize(payload, Program.Json);
            var bytes = Encoding.UTF8.GetBytes(json);
            return ws.SendAsync(bytes, WebSocketMessageType.Text, true, token);
        }
        catch
        {
            return Task.CompletedTask;
        }
    }
}
