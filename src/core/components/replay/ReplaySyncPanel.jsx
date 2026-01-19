import React, { useEffect, useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@core/components/ui/card';
import { Button } from '@core/components/ui/button';
import { Input } from '@core/components/ui/input';
import { Textarea } from '@core/components/ui/textarea';
import { Badge } from '@core/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@core/components/ui/dialog';
import { apiClient } from '@/api/apiClient';
import { toast } from 'sonner';
import { Plus, Download, Copy, Trash2, Video, Activity } from 'lucide-react';

const DRAFT_KEY = 'replay_sync_draft_v1';

const formatRelative = (dateString) => {
  if (!dateString) return '';
  const date = new Date(dateString);
  const diff = Math.max(0, Date.now() - date.getTime());
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
};

export default function ReplaySyncPanel({ currentSessionId, onLoad }) {
  const [items, setItems] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [sessionId, setSessionId] = useState(currentSessionId || '');
  const [lapStart, setLapStart] = useState('');
  const [lapEnd, setLapEnd] = useState('');
  const [cameraPreset, setCameraPreset] = useState('');
  const [tags, setTags] = useState('');
  const [notes, setNotes] = useState('');
  const [draft, setDraft] = useState(null);
  const [lastHash, setLastHash] = useState('');

  const payloadData = useMemo(() => ({
    sessionId,
    lapRange: {
      start: lapStart ? Number(lapStart) : undefined,
      end: lapEnd ? Number(lapEnd) : undefined,
    },
    cameraPreset,
    notes,
  }), [sessionId, lapStart, lapEnd, cameraPreset, notes]);

  const computeHash = (data) => {
    try { return JSON.stringify(data); } catch { return ''; }
  };

  const refresh = async () => {
    setIsLoading(true);
    try {
      const list = await apiClient.replaySync.list();
      setItems(list || []);
    } catch (error) {
      toast.error(`Failed to load replay sync items: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    refresh();
    const raw = localStorage.getItem(DRAFT_KEY);
    if (raw) {
      try { setDraft(JSON.parse(raw)); } catch { setDraft(null); }
    }
  }, []);

  // autosave draft every 30s
  useEffect(() => {
    const interval = setInterval(() => {
      const hash = computeHash(payloadData);
      if (hash && hash !== lastHash) {
        const draftPayload = {
          updatedAt: new Date().toISOString(),
          payload: { schemaVersion: 1, data: payloadData },
          provenance: { version: 1, source: 'ddre-app', schema: 'replay-sync.v1', lastEditor: 'local-user' },
        };
        localStorage.setItem(DRAFT_KEY, JSON.stringify(draftPayload));
        setLastHash(hash);
        setDraft(draftPayload);
      }
    }, 30000);
    return () => clearInterval(interval);
  }, [payloadData, lastHash]);

  useEffect(() => {
    if (currentSessionId) {
      setSessionId(currentSessionId);
    }
  }, [currentSessionId]);

  const handleSave = async () => {
    if (!title.trim()) {
      toast.error('Title is required');
      return;
    }
    if (!sessionId.trim()) {
      toast.error('Session ID is required');
      return;
    }

    const payload = {
      title: title.trim(),
      sessionId: sessionId.trim(),
      lapRange: (lapStart || lapEnd) ? {
        ...(lapStart ? { start: Number(lapStart) } : {}),
        ...(lapEnd ? { end: Number(lapEnd) } : {}),
      } : undefined,
      cameraPreset: cameraPreset || undefined,
      tags: tags ? tags.split(',').map((t) => t.trim()).filter(Boolean) : [],
      notes,
      payload: {
        schemaVersion: 1,
        data: payloadData,
      },
      provenance: {
        version: 1,
        source: 'ddre-app',
        schema: 'replay-sync.v1',
        lastEditor: 'local-user',
      },
    };

    try {
      const created = await apiClient.replaySync.create(payload);
      toast.success('Replay sync saved');
      setItems((prev) => [created, ...prev]);
      setDialogOpen(false);
      setTitle(''); setTags(''); setNotes(''); setCameraPreset('');
      setLapStart(''); setLapEnd('');
      setLastHash(computeHash(payloadData));
    } catch (error) {
      toast.error(`Save failed: ${error.message}`);
    }
  };

  const handleLoad = (item) => {
    const data = item?.payload?.data;
    if (!data) return;
    onLoad?.(data);
    toast.success(`Loaded replay sync "${item.title}" (${formatRelative(item.updatedAt)})`);
  };

  const handleDelete = async (id) => {
    try {
      await apiClient.replaySync.delete(id);
      setItems((prev) => prev.filter((i) => i.id !== id));
      toast.success('Deleted');
    } catch (error) {
      toast.error(`Delete failed: ${error.message}`);
    }
  };

  const handleDuplicate = async (id, titleOverride) => {
    try {
      const dup = await apiClient.replaySync.duplicate(id, { title: titleOverride });
      setItems((prev) => [dup, ...prev]);
      toast.success('Duplicated');
    } catch (error) {
      toast.error(`Duplicate failed: ${error.message}`);
    }
  };

  const restoreDraft = () => {
    if (!draft?.payload?.data) return;
    const data = draft.payload.data;
    setSessionId(data.sessionId || '');
    setLapStart(data.lapRange?.start ?? '');
    setLapEnd(data.lapRange?.end ?? '');
    setCameraPreset(data.cameraPreset || '');
    setNotes(data.notes || '');
    toast.success('Draft restored');
  };

  return (
    <Card className="bg-white/5/60 border-white/10">
      <CardHeader className="pb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <CardTitle className="text-sm font-medium text-white flex items-center gap-2">
          <Video className="w-4 h-4 text-sky-400" />
          Replay Sync
        </CardTitle>
        <div className="flex gap-2">
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button size="sm" className="bg-sky-600 hover:bg-sky-500">
                <Plus className="w-4 h-4 mr-1" /> Save replay context
              </Button>
            </DialogTrigger>
            <DialogContent className="bg-white/5 border-white/10 text-white">
              <DialogHeader>
                <DialogTitle>Save replay context</DialogTitle>
              </DialogHeader>
              <div className="space-y-3">
                <div className="space-y-1">
                  <label className="text-sm text-white/80">Title</label>
                  <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Spa race replay" className="bg-white/10 border-white/15 text-white" />
                </div>
                <div className="space-y-1">
                  <label className="text-sm text-white/80">Session ID</label>
                  <Input value={sessionId} onChange={(e) => setSessionId(e.target.value)} placeholder="session_..." className="bg-white/10 border-white/15 text-white" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-sm text-white/80">Lap start</label>
                    <Input value={lapStart} onChange={(e) => setLapStart(e.target.value)} placeholder="e.g. 5" className="bg-white/10 border-white/15 text-white" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-sm text-white/80">Lap end</label>
                    <Input value={lapEnd} onChange={(e) => setLapEnd(e.target.value)} placeholder="e.g. 12" className="bg-white/10 border-white/15 text-white" />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-sm text-white/80">Camera preset</label>
                  <Input value={cameraPreset} onChange={(e) => setCameraPreset(e.target.value)} placeholder="TV cam / onboard" className="bg-white/10 border-white/15 text-white" />
                </div>
                <div className="space-y-1">
                  <label className="text-sm text-white/80">Tags (comma separated)</label>
                  <Input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="spa, race, rain" className="bg-white/10 border-white/15 text-white" />
                </div>
                <div className="space-y-1">
                  <label className="text-sm text-white/80">Notes</label>
                  <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Context, incidents, timing markers" className="bg-white/10 border-white/15 text-white" />
                </div>
              </div>
              <DialogFooter>
                <Button variant="ghost" onClick={() => setDialogOpen(false)} className="text-white">Cancel</Button>
                <Button onClick={handleSave} className="bg-sky-600 hover:bg-sky-500">Save</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <Button size="sm" variant="outline" className="border-white/15 text-white" onClick={refresh}>
            <Download className="w-4 h-4 mr-1" /> Refresh
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {draft && (
          <div className="flex items-center justify-between px-3 py-2 rounded-md bg-amber-500/10 border border-amber-500/30 text-amber-200">
            <div className="flex items-center gap-2 text-sm">
              <Activity className="w-4 h-4" /> Unsaved draft from {formatRelative(draft.updatedAt)}
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" className="border-amber-500 bg-amber-500/20 text-amber-100 hover:bg-amber-500/30 hover:text-amber-50" onClick={restoreDraft}>Restore</Button>
              <Button size="sm" variant="ghost" className="text-amber-100 hover:bg-amber-500/20 hover:text-amber-50" onClick={() => { localStorage.removeItem(DRAFT_KEY); setDraft(null); }}>Dismiss</Button>
            </div>
          </div>
        )}

        {isLoading ? (
          <p className="text-sm text-white/80">Loading replay sync items...</p>
        ) : items.length === 0 ? (
          <p className="text-sm text-white/60">No replay sync items yet. Save one to start.</p>
        ) : (
          <div className="space-y-2">
            {items.map((item) => (
              <div key={item.id} className="flex items-center justify-between px-3 py-2 rounded-md bg-white/10 border border-white/15">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-white text-sm font-medium">
                    {item.title}
                    <span className="text-xs text-white/60">{formatRelative(item.updatedAt)}</span>
                  </div>
                  <div className="flex flex-wrap gap-1 text-xs text-white/60">
                    <span>Session: {item.sessionId}</span>
                    {item.lapRange && (item.lapRange.start !== undefined || item.lapRange.end !== undefined) && (
                      <span>• Laps {item.lapRange.start ?? '?'} - {item.lapRange.end ?? '?'}</span>
                    )}
                    {item.cameraPreset && <span>• Cam {item.cameraPreset}</span>}
                    {(item.tags || []).map((tag) => (
                      <Badge key={tag} className="bg-white/30 text-white border-white/20 text-[11px]">{tag}</Badge>
                    ))}
                    <Badge className="bg-white/30 text-white border-white/20 text-[11px]">v{item?.payload?.schemaVersion || 1}</Badge>
                  </div>
                </div>
                <div className="flex gap-1">
                  <Button size="sm" variant="secondary" className="bg-sky-600 hover:bg-sky-500 text-white" onClick={() => handleLoad(item)}>
                    Load
                  </Button>
                  <Button size="sm" variant="outline" className="border-white/15 text-white" onClick={() => handleDuplicate(item.id)}>
                    <Copy className="w-4 h-4" />
                  </Button>
                  <Button size="sm" variant="destructive" className="bg-red-600 hover:bg-red-500" onClick={() => handleDelete(item.id)}>
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
