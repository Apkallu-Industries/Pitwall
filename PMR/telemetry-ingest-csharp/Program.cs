using WorldOfMotorRacingTelemetry;

Console.WriteLine("World of Motor Racing Telemetry Ingest");
Console.WriteLine("--------------------------------------");

// Default connection string - adjust as needed
var connString = Environment.GetEnvironmentVariable("MYSQL_CONNECTION_STRING") 
                 ?? "Server=127.0.0.1;Database=ddre_telemetry;Uid=root;Pwd=root;";

Console.WriteLine($"Using database: {connString}");

var dbWriter = new DatabaseWriter(connString);
var parser = new PacketParser(dbWriter);
using var receiver = new TelemetryReceiver(parser);

try
{
    receiver.Start();
    Console.WriteLine("Press Enter to exit...");
    Console.ReadLine();
}
catch (Exception ex)
{
    Console.WriteLine($"Fatal error: {ex.Message}");
}
finally
{
    receiver.Stop();
}
