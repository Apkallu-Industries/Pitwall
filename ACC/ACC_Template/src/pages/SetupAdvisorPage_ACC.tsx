import React, { useState } from 'react';
import { parseACCSetupFile } from '../parsers/parseACCSetupFile';
import { ACC_PHASER_TO_PHASE, mapACCPhaserToPhase } from '../phasing/ACCPhaserToPhase';
import { ProblemSelector_ACC } from '../components/ProblemSelector_ACC';
import { SuggestionsDisplay_ACC } from '../components/SuggestionsDisplay_ACC';
import { aiOrchestrator, ProblemSelection, Suggestion, AnalyzeRequest } from '../../../../src/lib/aiOrchestrator';

export default function SetupAdvisorPage_ACC() {
    const [file, setFile] = useState<File | null>(null);
    const [parsedSetup, setParsedSetup] = useState<any>(null);
    const [problemSelection, setProblemSelection] = useState<ProblemSelection>({
        issueType: 'Unknown',
        severity: 'Moderate',
        phase: 'General',
        throttleState: 'Unknown'
    });
    const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
    const [loading, setLoading] = useState(false);
    const [mode, setMode] = useState<'deterministic' | 'llm' | 'auto'>('auto');

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const f = e.target.files?.[0] ?? null;
        if (f) {
            setFile(f);
            const content = await f.text();
            const parsed = await parseACCSetupFile(content, f.name);
            setParsedSetup(parsed);
            console.log('[ACC Advisor] Parsed setup file:', f.name);
        }
    };

    const handleAnalyze = async () => {
        if (!parsedSetup) return;

        setLoading(true);
        try {
            const request: AnalyzeRequest = {
                setupFile: parsedSetup,
                problemSelection,
                mode,
                phaserToPhase: mapACCPhaserToPhase,
                userContext: {
                    carModel: parsedSetup.parsed['carName'] || 'Unknown ACC Car',
                },
            };

            const result = await aiOrchestrator.analyze(request);
            setSuggestions(result.suggestions);
        } catch (err) {
            console.error('[ACC Advisor] Analysis failed:', err);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="p-6 space-y-8 max-w-5xl mx-auto">
            <header className="flex flex-col gap-2">
                <h1 className="text-3xl font-black text-white tracking-tighter uppercase italic">
                    ACC Expert <span className="text-orange-500">Advisory</span>
                </h1>
                <p className="text-slate-400 text-sm font-medium">Deterministic flowchart-driven setup optimization for Assetto Corsa Competizione.</p>
            </header>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Input Column */}
                <div className="lg:col-span-1 space-y-6">
                    <section className="space-y-4">
                        <h2 className="text-xs font-black text-slate-500 uppercase tracking-widest border-b border-slate-800 pb-2">Setup Import</h2>
                        <div className="relative group">
                            <input
                                type="file"
                                accept=".json"
                                onChange={handleFileChange}
                                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                            />
                            <div className={`p-6 border-2 border-dashed rounded-lg transition-all flex flex-col items-center gap-2 ${file ? 'border-orange-500/50 bg-orange-500/5' : 'border-slate-700 bg-slate-900/50 group-hover:border-slate-500'
                                }`}>
                                <div className="text-2xl">{file ? '📄' : '📤'}</div>
                                <div className="text-center">
                                    <p className="text-sm font-bold text-slate-200">{file ? file.name : 'Drop .json file'}</p>
                                    <p className="text-[10px] text-slate-500 uppercase tracking-wider">{file ? `${(file.size / 1024).toFixed(1)} KB` : 'Native ACC Format'}</p>
                                </div>
                            </div>
                        </div>
                    </section>

                    <section className="space-y-4">
                        <h2 className="text-xs font-black text-slate-500 uppercase tracking-widest border-b border-slate-800 pb-2">Intelligence Mode</h2>
                        <div className="flex bg-slate-900 rounded-lg p-1 border border-slate-800">
                            {(['auto', 'deterministic', 'llm'] as const).map((m) => (
                                <button
                                    key={m}
                                    onClick={() => setMode(m)}
                                    className={`flex-1 py-2 text-[10px] font-black uppercase tracking-widest rounded transition-all ${mode === m ? 'bg-orange-600 text-white shadow-lg' : 'text-slate-500 hover:text-slate-300'
                                        }`}
                                >
                                    {m}
                                </button>
                            ))}
                        </div>
                    </section>
                </div>

                {/* Action Column */}
                <div className="lg:col-span-2 space-y-8">
                    <section className="space-y-4">
                        <h2 className="text-xs font-black text-slate-500 uppercase tracking-widest border-b border-slate-800 pb-2">Handler's Report</h2>
                        <ProblemSelector_ACC
                            value={problemSelection}
                            onChange={setProblemSelection}
                            disabled={loading}
                        />
                    </section>

                    <button
                        onClick={handleAnalyze}
                        disabled={!parsedSetup || loading}
                        className={`w-full py-4 rounded-lg font-black uppercase tracking-widest transition-all ${!parsedSetup || loading
                            ? 'bg-slate-800 text-slate-600 cursor-not-allowed'
                            : 'bg-gradient-to-r from-orange-600 to-red-600 text-white hover:scale-[1.01] hover:shadow-xl active:scale-[0.99] shadow-orange-500/20'
                            }`}
                    >
                        {loading ? 'Consulting the Cathedral...' : 'Generate Expert Verdict'}
                    </button>

                    <section className="space-y-4">
                        <h2 className="text-xs font-black text-slate-500 uppercase tracking-widest border-b border-slate-800 pb-2">Verdicts</h2>
                        <SuggestionsDisplay_ACC
                            suggestions={suggestions}
                            loading={loading}
                        />
                    </section>
                </div>
            </div>
        </div>
    );
}
