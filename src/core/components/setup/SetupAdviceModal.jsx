import React, { useState, useEffect } from 'react';
import { X, Minimize2, Maximize2, ExternalLink, Pin, PinOff, FileDown } from 'lucide-react';
import { Button } from '@core/components/ui/button';
import { Badge } from '@core/components/ui/badge';
import SetupAdvice from './SetupAdvice';
import DriverCoaching from './DriverCoaching';
import SetupConfiguration from './SetupConfiguration';
import jsPDF from 'jspdf';
import { toast } from 'sonner';

export default function SetupAdviceModal({ 
  isOpen, 
  onClose, 
  advice, 
  coaching, 
  session,
  analysisMode = 'both',
  voiceId,
  onShare 
}) {
  const [isDragging, setIsDragging] = useState(false);
  const [position, setPosition] = useState({ x: 100, y: 100 });
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [isMinimized, setIsMinimized] = useState(false);
  const [isPinned, setIsPinned] = useState(false);
  const [unitSystem, setUnitSystem] = useState(() => localStorage.getItem('ddre_unit_system') || 'imperial');

  const [activeTab, setActiveTab] = useState('setup');

  useEffect(() => {
    localStorage.setItem('ddre_unit_system', unitSystem);
  }, [unitSystem]);

  useEffect(() => {
    if (isOpen) {
      // Center modal on open
      setPosition({
        x: (window.innerWidth - 900) / 2,
        y: 50
      });

      // When the modal opens, set the active tab based on the analysis mode requested
      if (analysisMode === 'coaching' && coaching) {
        setActiveTab('coaching');
      } else if (analysisMode === 'setup' && advice) {
        setActiveTab('setup');
      } else if (advice) { // Default for 'both' or if 'setup' is preferred and available
        setActiveTab('setup');
      } else if (coaching) { // Fallback if only coaching is available
        setActiveTab('coaching');
      }
    }
  }, [isOpen, analysisMode, advice, coaching]);

  const handleMouseDown = (e) => {
    if (e.target.closest('.modal-header')) {
      setIsDragging(true);
      setDragOffset({
        x: e.clientX - position.x,
        y: e.clientY - position.y
      });
    }
  };

  const handleMouseMove = (e) => {
    if (isDragging) {
      setPosition({
        x: e.clientX - dragOffset.x,
        y: e.clientY - dragOffset.y
      });
    }
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  useEffect(() => {
    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
      return () => {
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseup', handleMouseUp);
      };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDragging, dragOffset]);

  const openInNewWindow = async () => {
    // Use IPC to open a persistent pop-out managed by the Main process
    if (window.electronAPI?.popoutWindow?.open) {
      const result = await window.electronAPI.popoutWindow.open('setup-advice', { advice, coaching, session });
      if (!result.success) {
        toast.error('Failed to open pop-out window.');
      }
    } else {
      // Fallback for web browser (non-Electron)
      localStorage.setItem('last_setup_advice_context', JSON.stringify({ advice, coaching, session }));
      const newWindow = window.open('/#/SetupAdviceWindow', 'SetupAdvice', 'width=900,height=800,left=100,top=100');
      if (newWindow) {
        newWindow.setupData = { advice, coaching, session };
      }
    }
  };

  const exportToPDF = () => {
    try {
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 15;
      const maxWidth = pageWidth - (margin * 2);
      let yPos = margin;

      // Helper to add new page if needed
      const checkPageBreak = (requiredSpace = 20) => {
        if (yPos + requiredSpace > pageHeight - margin) {
          pdf.addPage();
          yPos = margin;
        }
      };

      // Helper to wrap text
      const addText = (text, fontSize, color = [0, 0, 0], isBold = false) => {
        pdf.setFontSize(fontSize);
        pdf.setTextColor(...color);
        if (isBold) pdf.setFont(undefined, 'bold');
        else pdf.setFont(undefined, 'normal');
        
        // Replace degree symbols and other special characters
        const cleanText = text
          .replace(/°/g, 'deg')
          .replace(/→/g, '->')
          .replace(/•/g, '*')
          .replace(/—/g, '-')
          .replace(/–/g, '-');
        
        const lines = pdf.splitTextToSize(cleanText, maxWidth);
        lines.forEach(line => {
          checkPageBreak();
          pdf.text(line, margin, yPos);
          yPos += fontSize * 0.5;
        });
        yPos += 3;
      };

      // Header
      pdf.setFillColor(240, 240, 240);
      pdf.rect(0, 0, pageWidth, 40, 'F');
      pdf.setFontSize(20);
      pdf.setTextColor(220, 38, 38);
      pdf.setFont(undefined, 'bold');
      pdf.text('DDRE - Setup Analysis Report', margin, 15);
      
      // Session details
      pdf.setFontSize(10);
      pdf.setTextColor(60, 60, 60);
      pdf.text(`${session?.car_name || 'Unknown Car'} - ${session?.track_name || 'Unknown Track'}`, margin, 25);
      pdf.text(`${new Date().toLocaleDateString()} - ${session?.game?.toUpperCase() || 'ACEVO'}`, margin, 32);
      
      yPos = 50;

      // Coaching Section
      if (coaching) {
        checkPageBreak(30);
        addText('DRIVER COACHING', 14, [14, 165, 233], true);
        yPos += 2;
        
        const coachingText = coaching
          .replace(/#{1,6}\s?/g, '')
          .replace(/\*\*/g, '')
          .replace(/\*/g, '')
          .replace(/`/g, '')
          .trim();
        
        addText(coachingText, 9, [40, 40, 40]);
        yPos += 5;
      }

      // Setup Configurations
      if (session?.setup_configurations?.length > 0) {
        session.setup_configurations.forEach((config, idx) => {
          checkPageBreak(30);
          addText(`SETUP ${idx + 1}: ${config.name || config.variant}`, 12, [217, 119, 6], true);
          addText(config.description || '', 9, [60, 60, 60]);
          yPos += 2;

          // Suspension
          if (config.suspension) {
            addText('Suspension:', 10, [80, 80, 80], true);
            Object.entries(config.suspension).forEach(([key, values]) => {
              if (typeof values === 'object') {
                const text = `  ${key}: F: ${values.front || 'N/A'} | R: ${values.rear || 'N/A'}`;
                addText(text, 8, [60, 60, 60]);
              }
            });
          }

          // Dampers
          if (config.dampers) {
            checkPageBreak();
            addText('Dampers:', 10, [80, 80, 80], true);
            Object.entries(config.dampers).forEach(([key, values]) => {
              if (typeof values === 'object') {
                const text = `  ${key}: F: ${values.front || 'N/A'} | R: ${values.rear || 'N/A'}`;
                addText(text, 8, [60, 60, 60]);
              }
            });
          }

          // Aero
          if (config.aero) {
            checkPageBreak();
            addText('Aero:', 10, [80, 80, 80], true);
            Object.entries(config.aero).forEach(([key, value]) => {
              if (typeof value !== 'object') {
                addText(`  ${key}: ${value}`, 8, [60, 60, 60]);
              }
            });
          }

          // Differential
          if (config.differential) {
            checkPageBreak();
            addText('Differential:', 10, [80, 80, 80], true);
            Object.entries(config.differential).forEach(([key, value]) => {
              addText(`  ${key}: ${value}`, 8, [60, 60, 60]);
            });
          }

          // Tires
          if (config.tires) {
            checkPageBreak();
            addText('Tires:', 10, [80, 80, 80], true);
            if (config.tires.pressures) {
              const p = config.tires.pressures;
              addText(`  Pressures: FL: ${p.fl} | FR: ${p.fr} | RL: ${p.rl} | RR: ${p.rr}`, 8, [60, 60, 60]);
            }
            if (config.tires.compound) {
              addText(`  Compound: ${config.tires.compound}`, 8, [60, 60, 60]);
            }
          }

          yPos += 5;
        });
      }

      // Phase 8.6: Sector Mastery Map
      if (session?.sectorDNA && Object.keys(session.sectorDNA).length > 0) {
        checkPageBreak(60);
        addText('CORNER MASTERY HEATMAP', 14, [168, 85, 247], true);
        yPos += 2;
        
        addText('High-resolution sector analysis based on real-time telemetry.', 9, [100, 100, 100]);
        yPos += 5;

        const sectors = Object.entries(session.sectorDNA)
          .sort(([a], [b]) => parseInt(a) - parseInt(b));

        const boxSize = 25;
        const boxPadding = 5;
        const columns = 5;
        const startX = margin;

        sectors.forEach(([id, dna], idx) => {
          const col = idx % columns;
          const row = Math.floor(idx / columns);
          const x = startX + (col * (boxSize + boxPadding));
          const y = yPos + (row * (boxSize + boxPadding));

          // Check page break for new row
          if (col === 0) checkPageBreak(boxSize + 10);

          // Calculate performance score
          const score = Math.round((dna.smoothness + dna.slipMastery + dna.sympathy) / 3);
          
          // Performance-based color
          let color = [30, 30, 30]; // Dark default
          if (score < 60) color = [244, 63, 94]; // Red
          else if (score < 80) color = [245, 158, 11]; // Amber
          else if (score < 92) color = [16, 185, 129]; // Emerald
          else color = [168, 85, 247]; // Elite Purple

          // Draw Box
          pdf.setFillColor(...color);
          pdf.rect(x, y, boxSize, boxSize, 'F');
          
          // Draw Label
          pdf.setTextColor(255, 255, 255);
          pdf.setFontSize(8);
          pdf.setFont(undefined, 'bold');
          pdf.text(`S${id}`, x + 2, y + 8);
          
          // Draw Score
          pdf.setFontSize(10);
          pdf.text(`${score}%`, x + 5, y + 18);
        });

        // Update yPos after grid
        const totalRows = Math.ceil(sectors.length / columns);
        yPos += (totalRows * (boxSize + boxPadding)) + 10;

        // Legend
        const legendY = yPos;
        pdf.setFontSize(7);
        pdf.setTextColor(150, 150, 150);
        pdf.text('LEGEND: RED < 60% | AMBER < 80% | EMERALD < 92% | PURPLE 92%+', margin, legendY);
        yPos += 10;
      }
      if (advice) {
        checkPageBreak(30);
        addText('SETUP ENGINEERING ANALYSIS', 14, [220, 38, 38], true);
        yPos += 2;
        
        const adviceText = advice
          .replace(/#{1,6}\s?/g, '')
          .replace(/\*\*/g, '')
          .replace(/\*/g, '')
          .replace(/`/g, '')
          .replace(/```json[\s\S]*?```/g, '')
          .trim();
        
        addText(adviceText, 9, [40, 40, 40]);
      }

      // Footer
      pdf.setFontSize(8);
      pdf.setTextColor(120, 120, 120);
      pdf.text('Generated by DDRE - Licensed to Black-Net Systems', margin, pageHeight - 10);

      // Save
      const fileName = `DDRE_Setup_${session?.track_name?.replace(/\s+/g, '_')}_${new Date().getTime()}.pdf`;
      pdf.save(fileName);
      toast.success('PDF exported successfully!');
    } catch (error) {
      toast.error('Failed to export PDF: ' + error.message);
      console.error(error);
    }
  };


  if (!isOpen) return null;

  if (isMinimized) {
    return (
      <div
        style={{
          position: 'fixed',
          left: position.x,
          top: position.y,
          zIndex: isPinned ? 10000 : 1000
        }}
        onMouseDown={handleMouseDown}
        className="cursor-move"
      >
        <div className="bg-white/5/95 backdrop-blur border border-cyan-500/50 rounded-lg p-3 shadow-2xl">
          <div className="flex items-center gap-2">
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8 text-cyan-400 hover:text-cyan-300"
              onClick={() => setIsMinimized(false)}
            >
              <Maximize2 className="w-4 h-4" />
            </Button>
            <span className="text-xs font-semibold text-white">Analysis Results</span>
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8 text-red-400 hover:text-red-300"
              onClick={onClose}
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>

      {/* Modal */}
      <div
        style={{
          position: 'fixed',
          left: position.x,
          top: position.y,
          zIndex: isPinned ? 10000 : 1000,
          width: '900px',
          maxWidth: '90vw'
        }}
        onMouseDown={handleMouseDown}
        className="bg-white/5/95 backdrop-blur border border-white/10 rounded-xl shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="modal-header flex items-center justify-between px-4 py-3 border-b border-white/10 cursor-move bg-white/5/50">
          <div className="flex items-center gap-3">
            <span className="text-sm font-semibold text-white">Cathedral Intelligence Hub</span>
            {session && (
              <div className="flex items-center gap-2 text-xs text-white">
                <Badge variant="outline" className="text-xs bg-white/10/80 text-white border-white/15">{session.car_name}</Badge>
                <span className="text-white/60">•</span>
                <Badge variant="outline" className="text-xs bg-white/10/80 text-white border-white/15">{session.track_name}</Badge>
              </div>
            )}
          </div>
          <div className="flex items-center gap-1">
            <div className="flex items-center gap-1 mr-2 bg-white/10/70 border border-white/15 rounded-lg px-1 py-0.5">
              <Button
                size="sm"
                variant="ghost"
                className={`h-7 px-2 text-xs ${unitSystem === 'imperial' ? 'bg-cyan-500/20 text-cyan-200' : 'text-white'}`}
                onClick={() => setUnitSystem('imperial')}
              >
                PSI
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className={`h-7 px-2 text-xs ${unitSystem === 'metric' ? 'bg-cyan-500/20 text-cyan-200' : 'text-white'}`}
                onClick={() => setUnitSystem('metric')}
              >
                bar
              </Button>
            </div>
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8 text-white/80 hover:text-green-400"
              onClick={exportToPDF}
              title="Export to PDF"
            >
              <FileDown className="w-4 h-4" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8 text-white/80 hover:text-cyan-400"
              onClick={() => setIsPinned(!isPinned)}
              title={isPinned ? "Unpin window" : "Pin window (always on top)"}
            >
              {isPinned ? <Pin className="w-4 h-4" /> : <PinOff className="w-4 h-4" />}
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8 text-white/80 hover:text-cyan-400"
              onClick={openInNewWindow}
              title="Open in new window"
            >
              <ExternalLink className="w-4 h-4" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8 text-white/80 hover:text-cyan-400"
              onClick={() => setIsMinimized(true)}
            >
              <Minimize2 className="w-4 h-4" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8 text-red-400 hover:text-red-300"
              onClick={onClose}
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-white/10 bg-black/20">
          <button
            onClick={() => setActiveTab('setup')}
            className={`flex-1 py-2.5 text-xs font-semibold flex items-center justify-center gap-2 transition-all border-b-2 ${
              activeTab === 'setup' 
                ? 'text-cyan-400 border-cyan-500 bg-cyan-500/5' 
                : 'text-white/60 border-transparent hover:text-white hover:bg-white/10/30'
            }`}
          >
            <Pin className="w-3.5 h-3.5" />
            Setup Analysis
            {advice && <Badge className="ml-1 h-4 px-1 bg-cyan-500/20 text-cyan-400 border-transparent">New</Badge>}
          </button>
          <button
            onClick={() => setActiveTab('coaching')}
            className={`flex-1 py-2.5 text-xs font-semibold flex items-center justify-center gap-2 transition-all border-b-2 ${
              activeTab === 'coaching' 
                ? 'text-purple-400 border-purple-500 bg-purple-500/5' 
                : 'text-white/60 border-transparent hover:text-white hover:bg-white/10/30'
            }`}
          >
            <Maximize2 className="w-3.5 h-3.5 rotate-45" /> 
            Driver Coaching
            {coaching && <Badge className="ml-1 h-4 px-1 bg-purple-500/20 text-purple-400 border-transparent">New</Badge>}
          </button>
        </div>

        {/* Content Area */}
        <div className="overflow-y-auto max-h-[calc(100vh-200px)] p-0 custom-scrollbar">
          {activeTab === 'setup' ? (
            <div className="p-4 space-y-4 animate-in fade-in slide-in-from-left-2 duration-300">
              {session?.setup_configurations?.length > 0 && (
                <SetupConfiguration 
                  configurations={session.setup_configurations}
                  game={session.game}
                  sessionId={session?.id}
                  trackName={session.track_name}
                  carName={session.car_name}
                  unitSystem={unitSystem}
                />
              )}
              
              {advice ? (
                <SetupAdvice 
                  advice={advice} 
                  session={session} 
                  voiceId={voiceId}
                  unitSystem={unitSystem}
                  onShare={onShare}
                />
              ) : (
                <div className="py-12 text-center border border-dashed border-white/10 rounded-xl bg-white/5/30">
                  <PinOff className="w-12 h-12 text-white/30 mx-auto mb-3" />
                  <p className="text-white/60">No setup analysis generated for this session.</p>
                  <p className="text-xs text-white/40 mt-1">Run "Get Setup Analysis" to see engineering feedback.</p>
                </div>
              )}
            </div>
          ) : (
            <div className="p-4 space-y-4 animate-in fade-in slide-in-from-right-2 duration-300">
              {coaching ? (
                <DriverCoaching 
                  coaching={coaching}
                  session={session}
                  unitSystem={unitSystem}
                />
              ) : (
                <div className="py-12 text-center border border-dashed border-white/10 rounded-xl bg-white/5/30">
                  <span className="text-4xl block mb-3 opacity-20">🏁</span>
                  <p className="text-white/60">No driver coaching logs for this session.</p>
                  <p className="text-xs text-white/40 mt-1">Run "Get Driver Coaching" to see technique feedback.</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
}