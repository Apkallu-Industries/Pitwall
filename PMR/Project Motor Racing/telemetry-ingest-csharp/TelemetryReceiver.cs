using System.Net;
using System.Net.Sockets;

namespace WorldOfMotorRacingTelemetry;

public class TelemetryReceiver : IDisposable
{
    private const string MulticastGroup = "224.0.0.150";
    private const int Port = 7576;
    private UdpClient? _udpClient;
    private bool _running;
    private Thread? _receiveThread;
    private readonly PacketParser _parser;

    public TelemetryReceiver(PacketParser parser)
    {
        _parser = parser;
    }

    public void Start()
    {
        if (_running) return;

        try
        {
            _udpClient = new UdpClient();
            _udpClient.Client.SetSocketOption(SocketOptionLevel.Socket, SocketOptionName.ReuseAddress, true);
            _udpClient.ExclusiveAddressUse = false;
            _udpClient.Client.Bind(new IPEndPoint(IPAddress.Any, Port));
            _udpClient.JoinMulticastGroup(IPAddress.Parse(MulticastGroup));

            _running = true;
            _receiveThread = new Thread(ReceiveLoop)
            {
                IsBackground = true,
                Name = "TelemetryReceiverThread"
            };
            _receiveThread.Start();

            Console.WriteLine($"Listening for telemetry on {MulticastGroup}:{Port}...");
        }
        catch (Exception ex)
        {
            Console.WriteLine($"Failed to start receiver: {ex.Message}");
            throw;
        }
    }

    public void Stop()
    {
        _running = false;
        _udpClient?.Close();
        _udpClient = null;
    }

    private void ReceiveLoop()
    {
        var endPoint = new IPEndPoint(IPAddress.Any, Port);

        while (_running && _udpClient != null)
        {
            try
            {
                var buffer = _udpClient.Receive(ref endPoint);
                if (buffer.Length > 0)
                {
                    _parser.Parse(buffer, buffer.Length);
                }
            }
            catch (SocketException)
            {
                // Expected when closing
                if (_running) throw;
            }
            catch (ObjectDisposedException)
            {
                // Expected when closing
                break;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error receiving packet: {ex.Message}");
            }
        }
    }

    public void Dispose()
    {
        Stop();
        GC.SuppressFinalize(this);
    }
}
