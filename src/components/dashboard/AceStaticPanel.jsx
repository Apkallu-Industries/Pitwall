import React, { useEffect, useState } from "react";
import ArcheologyPanel from "../../../ACE/ACE_Template/components/ArcheologyPanel.jsx";
import { toast } from 'sonner';

/**
 * ACEVO Static Block Expedition Panel
 * Now re-inducted via the Cathedral Archeology Framework.
 */
export default function AceStaticPanel({ className }) {
  const [status, setStatus] = useState("unknown");
  const [meta, setMeta] = useState({
    smVersion: "",
    carModel: "",
    track: "",
    confidence: 0,
    origin: "Initial"
  });
  const [isScanning, setIsScanning] = useState(false);

  useEffect(() => {
    if (!window.electronAPI?.on) return;

    const cleanup = window.electronAPI.on('telemetry:metadata', (data) => {
      if (data) {
        setStatus(data.staticReady ? "decoded" : "scanning");
        setMeta({
          smVersion: data.smVersion,
          carModel: data.carModel,
          track: data.track,
          confidence: data.confidence,
          origin: data.origin || "Dynamic Scan"
        });
      }
    });

    const checkInitial = async () => {
      try {
        const response = await fetch('/api/ace/metadata');
        if (response.ok) {
          const res = await response.json();
          const metadata = res.metadata || res;
          if (metadata && (metadata.staticReady || metadata.valid)) {
            setStatus("decoded");
            setMeta({
              ...metadata,
              origin: metadata.origin || "Archeology"
            });
          }
        }
      } catch (e) {
        console.error("Failed to check initial ACE metadata:", e);
      }
    };
    checkInitial();

    return cleanup;
  }, []);

  const handleRescan = async () => {
    setIsScanning(true);
    setStatus("scanning");
    try {
      const response = await fetch('/api/ace/static-scan');
      if (response.ok) {
        toast.info("Archaeological scan initiated via Sovereign Bridge.");
      }
    } catch (e) {
      toast.error("Failed to trigger re-scan.");
    } finally {
      setTimeout(() => setIsScanning(false), 2000);
    }
  };

  return (
    <ArcheologyPanel
      title="ACEVO Archeology"
      status={status}
      meta={meta}
      isScanning={isScanning}
      onRescan={handleRescan}
      className={className}
    />
  );
}
