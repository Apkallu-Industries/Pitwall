import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Button } from "@core/components/ui/button";
import { Input } from "@core/components/ui/input";
import { Badge } from "@core/components/ui/badge";
import { Upload, FileText, Check, X } from 'lucide-react';
import { toast } from 'sonner';
import { apiClient } from '@/api/apiClient';

export default function SetupFileImporter({ onSetupImported, game = 'acevo' }) {
  const [file, setFile] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [parsedSetup, setParsedSetup] = useState(null);

  const handleFileSelect = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      setFile(selectedFile);
      setParsedSetup(null);
    }
  };

  const handleUpload = async () => {
    if (!file) return;

    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await apiClient.functions.invoke('parse-acevo-setup', formData);

      if (response.data.success) {
        setParsedSetup(response.data.setup);
        toast.success('Setup file parsed successfully!');
        if (onSetupImported) {
          onSetupImported(response.data.setup);
        }
      } else {
        toast.error('Failed to parse setup file');
      }
    } catch (error) {
      toast.error('Error uploading file: ' + error.message);
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <Card className="bg-white/5/50 border-white/10 backdrop-blur">
      <CardHeader className="pb-4">
        <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
          <FileText className="w-5 h-5 text-cyan-500" />
          Import Setup File
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Input
              type="file"
              accept=".ini,.txt,.setup"
              onChange={handleFileSelect}
              className="bg-white/10 border-white/15 text-white"
            />
            <Button
              onClick={handleUpload}
              disabled={!file || isUploading}
              className="bg-cyan-600 hover:bg-cyan-700 whitespace-nowrap"
            >
              <Upload className="w-4 h-4 mr-2" />
              {isUploading ? 'Parsing...' : 'Parse'}
            </Button>
          </div>
          {file && (
            <p className="text-white/60 text-sm flex items-center gap-2">
              <FileText className="w-3 h-3" />
              {file.name}
            </p>
          )}
        </div>

        {parsedSetup && (
          <div className="space-y-3 pt-2 border-t border-white/10">
            <div className="flex items-center gap-2 mb-2">
              <Check className="w-4 h-4 text-green-400" />
              <span className="text-white font-medium">Setup Imported</span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-sm">
              {parsedSetup.suspension && Object.keys(parsedSetup.suspension).length > 0 && (
                <Badge className="bg-purple-500/20 text-purple-400 border-purple-500/30">
                  Suspension: {Object.keys(parsedSetup.suspension).length} params
                </Badge>
              )}
              {parsedSetup.dampers && Object.keys(parsedSetup.dampers).length > 0 && (
                <Badge className="bg-blue-500/20 text-blue-400 border-blue-500/30">
                  Dampers: {Object.keys(parsedSetup.dampers).length} params
                </Badge>
              )}
              {parsedSetup.aero && Object.keys(parsedSetup.aero).length > 0 && (
                <Badge className="bg-cyan-500/20 text-cyan-400 border-cyan-500/30">
                  Aero: {Object.keys(parsedSetup.aero).length} params
                </Badge>
              )}
              {parsedSetup.differential && Object.keys(parsedSetup.differential).length > 0 && (
                <Badge className="bg-amber-500/20 text-amber-400 border-amber-500/30">
                  Diff: {Object.keys(parsedSetup.differential).length} params
                </Badge>
              )}
              {parsedSetup.tires && Object.keys(parsedSetup.tires).length > 0 && (
                <Badge className="bg-green-500/20 text-green-400 border-green-500/30">
                  Tires: {Object.keys(parsedSetup.tires).length} params
                </Badge>
              )}
            </div>

            <div className="bg-white/10 rounded-lg p-3 mt-2">
              <pre className="text-xs text-white/80 overflow-auto max-h-48">
                {JSON.stringify(parsedSetup, null, 2)}
              </pre>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}