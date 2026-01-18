using System.Buffers.Binary;
using System.Text;

namespace WorldOfMotorRacingTelemetry.Helpers;

public class ByteReader
{
    private readonly ReadOnlyMemory<byte> _buffer;
    private int _offset;

    public ByteReader(byte[] buffer)
    {
        _buffer = new ReadOnlyMemory<byte>(buffer);
        _offset = 0;
    }

    public byte ReadByte()
    {
        if (_offset >= _buffer.Length) throw new EndOfStreamException();
        return _buffer.Span[_offset++];
    }

    public ushort ReadUInt16()
    {
        if (_offset + 2 > _buffer.Length) throw new EndOfStreamException();
        var value = BinaryPrimitives.ReadUInt16LittleEndian(_buffer.Span.Slice(_offset, 2));
        _offset += 2;
        return value;
    }

    public int ReadInt32()
    {
        if (_offset + 4 > _buffer.Length) throw new EndOfStreamException();
        var value = BinaryPrimitives.ReadInt32LittleEndian(_buffer.Span.Slice(_offset, 4));
        _offset += 4;
        return value;
    }

    public uint ReadUInt32()
    {
        if (_offset + 4 > _buffer.Length) throw new EndOfStreamException();
        var value = BinaryPrimitives.ReadUInt32LittleEndian(_buffer.Span.Slice(_offset, 4));
        _offset += 4;
        return value;
    }

    public float ReadFloat()
    {
        if (_offset + 4 > _buffer.Length) throw new EndOfStreamException();
        var value = BinaryPrimitives.ReadSingleLittleEndian(_buffer.Span.Slice(_offset, 4));
        _offset += 4;
        return value;
    }

    public string ReadString()
    {
        var len = ReadByte();
        if (len == 0) return string.Empty;

        if (_offset + len > _buffer.Length) throw new EndOfStreamException();
        var str = Encoding.UTF8.GetString(_buffer.Span.Slice(_offset, len));
        _offset += len;
        // Remove null terminator if present (though usually length prefix implies exact bytes)
        return str.TrimEnd('\0');
    }

    public List<float> ReadFloatList()
    {
        var len = ReadByte();
        var list = new List<float>(len);
        for (int i = 0; i < len; i++)
        {
            list.Add(ReadFloat());
        }
        return list;
    }

    public void Skip(int count)
    {
        if (_offset + count > _buffer.Length) throw new EndOfStreamException();
        _offset += count;
    }
    
    public int Position => _offset;
}
