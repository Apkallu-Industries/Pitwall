import React, { useState, useRef, useEffect } from 'react';
import { Badge } from "@core/components/ui/badge";
import { Button } from "@core/components/ui/button";
import { X } from 'lucide-react';

export default function HexEditorView({ buffer, onRangeSelect, selectedRanges = [] }) {
  const [selectionStart, setSelectionStart] = useState(null);
  const [selectionEnd, setSelectionEnd] = useState(null);
  const [hoveredByte, setHoveredByte] = useState(null);
  const [isSelecting, setIsSelecting] = useState(false);
  
  const bytesPerRow = 16;
  const displayBytes = Math.min(buffer?.length || 0, 512);
  
  const handleByteMouseDown = (offset) => {
    setSelectionStart(offset);
    setSelectionEnd(offset);
    setIsSelecting(true);
  };
  
  const handleByteMouseEnter = (offset) => {
    if (isSelecting) {
      setSelectionEnd(offset);
    }
    setHoveredByte(offset);
  };
  
  const handleMouseUp = () => {
    if (isSelecting && selectionStart !== null && selectionEnd !== null) {
      const start = Math.min(selectionStart, selectionEnd);
      const end = Math.max(selectionStart, selectionEnd);
      onRangeSelect(start, end + 1);
      setIsSelecting(false);
      setSelectionStart(null);
      setSelectionEnd(null);
    }
  };
  
  useEffect(() => {
    document.addEventListener('mouseup', handleMouseUp);
    return () => document.removeEventListener('mouseup', handleMouseUp);
  }, [isSelecting, selectionStart, selectionEnd]);
  
  const isInCurrentSelection = (offset) => {
    if (selectionStart === null || selectionEnd === null) return false;
    const start = Math.min(selectionStart, selectionEnd);
    const end = Math.max(selectionStart, selectionEnd);
    return offset >= start && offset <= end;
  };
  
  const isInSavedRange = (offset) => {
    return selectedRanges.find(r => offset >= r.startOffset && offset < r.endOffset);
  };
  
  const getByteColor = (offset) => {
    const savedRange = isInSavedRange(offset);
    if (savedRange) {
      return 'bg-cyan-500/30 border-cyan-500/50';
    }
    if (isInCurrentSelection(offset)) {
      return 'bg-blue-500/40 border-blue-500/60';
    }
    if (hoveredByte === offset) {
      return 'bg-white/30 border-white/20';
    }
    return 'bg-white/10 border-white/15/50';
  };
  
  if (!buffer || buffer.length === 0) {
    return (
      <div className="text-center py-8 text-white/60">
        Upload a file to view hex editor
      </div>
    );
  }
  
  const rows = Math.ceil(displayBytes / bytesPerRow);
  
  return (
    <div className="space-y-4">
      {/* Selection Info */}
      {isSelecting && selectionStart !== null && selectionEnd !== null && (
        <div className="bg-blue-500/10 border border-blue-500/30 rounded-lg p-3">
          <p className="text-blue-400 text-sm">
            Selecting: {Math.min(selectionStart, selectionEnd)} - {Math.max(selectionStart, selectionEnd)}
            {' '}({Math.abs(selectionEnd - selectionStart) + 1} bytes)
          </p>
        </div>
      )}
      
      {/* Hex Grid */}
      <div className="bg-white/5 rounded-lg p-4 overflow-auto max-h-[600px] select-none">
        <div className="font-mono text-xs">
          {/* Header */}
          <div className="flex gap-2 mb-2 pb-2 border-b border-white/10">
            <div className="w-16 text-white/40">Offset</div>
            <div className="flex gap-1">
              {Array.from({ length: bytesPerRow }).map((_, i) => (
                <div key={i} className="w-7 text-center text-white/40">
                  {i.toString(16).toUpperCase()}
                </div>
              ))}
            </div>
            <div className="ml-4 text-white/40">ASCII</div>
          </div>
          
          {/* Rows */}
          {Array.from({ length: rows }).map((_, rowIdx) => {
            const rowOffset = rowIdx * bytesPerRow;
            const rowBytes = Math.min(bytesPerRow, displayBytes - rowOffset);
            
            return (
              <div key={rowIdx} className="flex gap-2 mb-1 hover:bg-white/10/30">
                {/* Offset */}
                <div className="w-16 text-white/40">
                  {rowOffset.toString(16).padStart(4, '0')}
                </div>
                
                {/* Hex Bytes */}
                <div className="flex gap-1">
                  {Array.from({ length: rowBytes }).map((_, colIdx) => {
                    const offset = rowOffset + colIdx;
                    const byte = buffer[offset];
                    const savedRange = isInSavedRange(offset);
                    
                    return (
                      <div
                        key={colIdx}
                        className={`w-7 h-6 flex items-center justify-center rounded cursor-pointer border transition-all ${getByteColor(offset)}`}
                        onMouseDown={() => handleByteMouseDown(offset)}
                        onMouseEnter={() => handleByteMouseEnter(offset)}
                        title={`Offset: ${offset}\nValue: ${byte.toString(16).padStart(2, '0').toUpperCase()} (${byte})${savedRange ? `\nField: ${savedRange.suggestedName || savedRange.patternType}` : ''}`}
                      >
                        <span className={savedRange ? 'text-cyan-300 font-bold' : 'text-white'}>
                          {byte.toString(16).padStart(2, '0').toUpperCase()}
                        </span>
                      </div>
                    );
                  })}
                  {/* Padding for incomplete rows */}
                  {Array.from({ length: bytesPerRow - rowBytes }).map((_, i) => (
                    <div key={`pad-${i}`} className="w-7" />
                  ))}
                </div>
                
                {/* ASCII */}
                <div className="ml-4 flex">
                  {Array.from({ length: rowBytes }).map((_, colIdx) => {
                    const offset = rowOffset + colIdx;
                    const byte = buffer[offset];
                    const char = byte >= 32 && byte <= 126 ? String.fromCharCode(byte) : '.';
                    
                    return (
                      <span
                        key={colIdx}
                        className={isInSavedRange(offset) ? 'text-cyan-400' : 'text-white/60'}
                      >
                        {char}
                      </span>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      
      {/* Legend */}
      <div className="flex gap-4 text-xs">
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 bg-cyan-500/30 border border-cyan-500/50 rounded"></div>
          <span className="text-white/80">Mapped Field</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 bg-blue-500/40 border border-blue-500/60 rounded"></div>
          <span className="text-white/80">Current Selection</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 bg-white/30 border border-white/20 rounded"></div>
          <span className="text-white/80">Hover</span>
        </div>
      </div>
      
      <p className="text-white/60 text-xs italic">
        Click and drag to select byte ranges • Showing first {displayBytes} bytes
      </p>
    </div>
  );
}