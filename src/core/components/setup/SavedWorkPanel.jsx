import React, { useEffect, useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@core/components/ui/card';
import { Button } from '@core/components/ui/button';
import { Input } from '@core/components/ui/input';
import { Textarea } from '@core/components/ui/textarea';
import { Badge } from '@core/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@core/components/ui/dialog';
import { apiClient } from '@/api/apiClient';
import { Plus, Save, Download, Copy, Trash2, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { useContext } from 'react';
import { SetupFormContext } from './SetupForm';

const DRAFT_KEY = 'saved_work_draft_v1';

function formatRelative(dateString) {
  if (!dateString) return '';
  const date = new Date(dateString);
  const now = Date.now();
  const diff = Math.max(0, now - date.getTime());
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export default function SavedWorkPanel({ formData: propsFormData, currentSetup: propsCurrentSetup, onLoad: propsOnLoad, compact = false, className = "" }) {
  const formContext = useContext(SetupFormContext);
  
  // Use context if available, otherwise fallback to props
  const formData = formContext?.formData || propsFormData;
  const currentSetup = formContext?.currentSetup || propsCurrentSetup;
  
  const [items, setItems] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saveTitle, setSaveTitle] = useState('');
  const [saveTags, setSaveTags] = useState('');
  const [saveNotes, setSaveNotes] = useState('');
  const [draftAvailable, setDraftAvailable] = useState(null);
  const [lastSaveHash, setLastSaveHash] = useState('');

  const payloadData = useMemo(() => ({ formData, currentSetup }), [formData, currentSetup]);

  const computeHash = (data) => {
    try {
      return JSON.stringify(data);
    } catch (_e) {
      return '';
    }
  };

  const refresh = async () => {
    setIsLoading(true);
    try {
      const list = await apiClient.savedWork.list();
      setItems(list || []);
    } catch (error) {
      toast.error(`Failed to load saved work: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    refresh();
    const draftRaw = localStorage.getItem(DRAFT_KEY);
    if (draftRaw) {
      try {
        const draft = JSON.parse(draftRaw);
        setDraftAvailable(draft);
      } catch (_e) {
        setDraftAvailable(null);
      }
    }
  }, []);

  // Autosave draft every 30s if data changed
  useEffect(() => {
    const interval = setInterval(() => {
      const hash = computeHash(payloadData);
      if (hash && hash !== lastSaveHash) {
        const draft = {
          updatedAt: new Date().toISOString(),
          payload: { schemaVersion: 1, data: payloadData },
          provenance: { version: 1, source: 'ddre-app', schema: 'saved-work.v1', lastEditor: 'local-user' },
        };
        localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
        setLastSaveHash(hash);
      }
    }, 30000);
    return () => clearInterval(interval);
  }, [payloadData, lastSaveHash]);

  const handleSave = async () => {
    if (!saveTitle.trim()) {
      toast.error('Title is required');
      return;
    }
    const payload = {
      title: saveTitle.trim(),
      tags: saveTags ? saveTags.split(',').map((t) => t.trim()).filter(Boolean) : [],
      notes: saveNotes,
      payload: {
        schemaVersion: 1,
        data: payloadData,
      },
      provenance: {
        version: 1,
        source: 'ddre-app',
        schema: 'saved-work.v1',
        lastEditor: 'local-user',
      },
    };

    try {
      const created = await apiClient.savedWork.create(payload);
      toast.success('Saved for later');
      setDialogOpen(false);
      setSaveTitle('');
      setSaveTags('');
      setSaveNotes('');
      setItems((prev) => [created, ...prev]);
      setLastSaveHash(computeHash(payloadData));
    } catch (error) {
      toast.error(`Save failed: ${error.message}`);
    }
  };

  const handleLoad = (item) => {
    const data = item?.payload?.data;
    if (!data) return;

    // Use context to apply loaded data if inside SetupForm
    if (formContext) {
      if (formContext.setFormData) {
        formContext.setFormData(prev => ({ ...prev, ...(data.formData || {}) }));
      }
      if (formContext.setSelectedGame && data.formData?.game) {
        formContext.setSelectedGame(data.formData.game);
      }
      if (formContext.setCurrentSetup) {
        formContext.setCurrentSetup(data.currentSetup || null);
      }
    }
    
    propsOnLoad?.(data.formData || {}, data.currentSetup || null);
    toast.success(`Loaded "${item.title}" (${formatRelative(item.updatedAt)})`);
  };

  const handleDelete = async (id) => {
    try {
      await apiClient.savedWork.delete(id);
      setItems((prev) => prev.filter((i) => i.id !== id));
      toast.success('Deleted');
    } catch (error) {
      toast.error(`Delete failed: ${error.message}`);
    }
  };

  const handleDuplicate = async (id, title) => {
    try {
      const dup = await apiClient.savedWork.duplicate(id, { title });
      setItems((prev) => [dup, ...prev]);
      toast.success('Duplicated');
    } catch (error) {
      toast.error(`Duplicate failed: ${error.message}`);
    }
  };

  const restoreDraft = () => {
    if (!draftAvailable?.payload?.data) return;
    onLoad?.(draftAvailable.payload.data.formData || {}, draftAvailable.payload.data.currentSetup || null);
    toast.success('Draft restored');
  };

  return (
    <Card className={`bg-white/5/60 border-white/10 backdrop-blur flex flex-col ${compact ? 'h-full overflow-hidden' : ''} ${className}`}>
      <CardHeader className={`${compact ? 'pb-2 pt-3 px-3' : 'pb-3'} flex flex-row items-center justify-between space-y-0`}>
        <CardTitle className="text-sm font-medium text-white flex items-center gap-2">
          <Save className={`w-4 h-4 text-emerald-400 ${compact ? 'w-3.5 h-3.5' : ''}`} />
          Save & Reuse
        </CardTitle>
        <div className="flex gap-1.5">
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button size="sm" className={`bg-emerald-600 hover:bg-emerald-500 ${compact ? 'h-7 px-2 text-[11px]' : ''}`}>
                <Plus className={`w-4 h-4 ${compact ? 'w-3 h-3 mr-1' : 'mr-1'}`} />
                {compact ? 'Save' : 'Save for later'}
              </Button>
            </DialogTrigger>
            <DialogContent className="bg-white/5 border-white/10 text-white">
              <DialogHeader>
                <DialogTitle>Save for later</DialogTitle>
              </DialogHeader>
              <div className="space-y-3">
                <div className="space-y-1">
                  <label className="text-sm text-white/80">Title</label>
                  <Input value={saveTitle} onChange={(e) => setSaveTitle(e.target.value)} placeholder="Spa GT3 baseline" className="bg-white/10 border-white/15 text-white" />
                </div>
                <div className="space-y-1">
                  <label className="text-sm text-white/80">Tags (comma separated)</label>
                  <Input value={saveTags} onChange={(e) => setSaveTags(e.target.value)} placeholder="spa, gt3, wet" className="bg-white/10 border-white/15 text-white" />
                </div>
                <div className="space-y-1">
                  <label className="text-sm text-white/80">Notes</label>
                  <Textarea value={saveNotes} onChange={(e) => setSaveNotes(e.target.value)} placeholder="Any context or reminders" className="bg-white/10 border-white/15 text-white" />
                </div>
              </div>
              <DialogFooter>
                <Button variant="ghost" onClick={() => setDialogOpen(false)} className="text-white">Cancel</Button>
                <Button onClick={handleSave} className="bg-emerald-600 hover:bg-emerald-500">Save</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          {!compact && (
            <Button size="sm" variant="outline" className="border-white/15 text-white" onClick={refresh}>
              <RotateCcw className="w-4 h-4 mr-1" /> Refresh
            </Button>
          )}
          {compact && (
            <Button size="sm" variant="ghost" className="h-7 w-7 p-0 border-white/10 text-white/80 hover:text-white" onClick={refresh}>
              <RotateCcw className="w-3.5 h-3.5" />
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className={`flex-1 ${compact ? 'px-3 pb-3 pt-0 overflow-y-auto min-h-0' : 'space-y-3'}`}>
        {draftAvailable && (
          <div className={`flex items-center justify-between rounded-md bg-amber-500/10 border border-amber-500/30 text-amber-200 mb-3 ${compact ? 'px-2 py-1.5' : 'px-3 py-2'}`}>
            <div className={`flex items-center gap-2 ${compact ? 'text-[10px]' : 'text-sm'}`}>
              <RotateCcw className={`${compact ? 'w-3 h-3' : 'w-4 h-4'}`} />
              {compact ? 'Draft available' : `Unsaved draft from ${formatRelative(draftAvailable.updatedAt)}`}
            </div>
            <div className="flex gap-1">
              <Button size="sm" variant="outline" className={`border-amber-500 bg-amber-500/20 text-amber-100 hover:bg-amber-500/30 hover:text-amber-50 ${compact ? 'h-6 px-1.5 text-[10px]' : ''}`} onClick={restoreDraft}>Restore</Button>
              <Button size="sm" variant="ghost" className={`text-amber-100 hover:bg-amber-500/20 hover:text-amber-50 ${compact ? 'h-6 px-1.5 text-[10px]' : ''}`} onClick={() => { localStorage.removeItem(DRAFT_KEY); setDraftAvailable(null); }}>Dismiss</Button>
            </div>
          </div>
        )}

        {isLoading ? (
          <p className="text-sm text-white/80">Loading...</p>
        ) : items.length === 0 ? (
          <p className={`text-white/60 ${compact ? 'text-[11px] mt-2' : 'text-sm'}`}>
            No saved work yet.
          </p>
        ) : (
          <div className={`${compact ? 'space-y-1.5' : 'space-y-2'}`}>
            {items.map((item) => (
              <div key={item.id} className={`flex items-center justify-between rounded-md bg-white/10/40 border border-white/15/50 hover:border-white/40 transition-colors ${compact ? 'px-2 py-1.5' : 'px-3 py-2'}`}>
                <div className="space-y-0.5 min-w-0 flex-1">
                  <div className={`flex items-center gap-2 text-white font-medium truncate ${compact ? 'text-xs' : 'text-sm'}`}>
                    {item.title}
                    <span className="text-[10px] text-white/60 whitespace-nowrap">{formatRelative(item.updatedAt)}</span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {(item.tags || []).slice(0, compact ? 2 : 5).map((tag) => (
                      <Badge key={tag} className={`bg-white/10/80 text-white/80 border-white/15 text-[10px] ${compact ? 'px-1 py-0' : ''}`}>{tag}</Badge>
                    ))}
                  </div>
                </div>
                <div className={`flex gap-1 ml-2 ${compact ? 'scale-90 origin-right' : ''}`}>
                  <Button size="sm" variant="secondary" className="bg-emerald-600/20 text-emerald-400 hover:bg-emerald-600 hover:text-white border border-emerald-500/30" onClick={() => handleLoad(item)}>
                    Load
                  </Button>
                  <Button size="sm" variant="ghost" className="w-8 h-8 p-0 text-white/80 hover:text-white" onClick={() => handleDuplicate(item.id)}>
                    <Copy className="w-3.5 h-3.5" />
                  </Button>
                  <Button size="sm" variant="ghost" className="w-8 h-8 p-0 text-white/80 hover:text-rose-400" onClick={() => handleDelete(item.id)}>
                    <Trash2 className="w-3.5 h-3.5" />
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
