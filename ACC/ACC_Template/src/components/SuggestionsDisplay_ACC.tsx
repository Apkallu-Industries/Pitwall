import React from 'react';
import { Suggestion } from '../../../../src/lib/aiOrchestrator';

type Props = {
    suggestions: Suggestion[];
    loading?: boolean;
};

export function SuggestionsDisplay_ACC({ suggestions, loading }: Props) {
    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center p-12 space-y-4">
                <div className="animate-spin text-4xl">⚙️</div>
                <p className="text-slate-400 font-medium animate-pulse">Cathedral Intelligence Analyzing ACC Setup...</p>
            </div>
        );
    }

    if (suggestions.length === 0) {
        return (
            <div className="p-8 text-center bg-slate-900/30 rounded-lg border border-dashed border-slate-700">
                <p className="text-slate-500">No suggestions yet. Select a handling issue and run analysis.</p>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="overflow-hidden rounded-lg border border-slate-700 bg-slate-900">
                <table className="w-full text-left border-collapse">
                    <thead>
                        <tr className="bg-slate-800/50 border-b border-slate-700">
                            <th className="p-3 text-xs font-bold text-slate-400 uppercase">Parameter</th>
                            <th className="p-3 text-xs font-bold text-slate-400 uppercase text-center">Current</th>
                            <th className="p-3 text-xs font-bold text-slate-400 uppercase text-center">New Value</th>
                            <th className="p-3 text-xs font-bold text-slate-400 uppercase text-center">Confidence</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                        {suggestions.map((s, idx) => (
                            <React.Fragment key={s.id || idx}>
                                <tr className="hover:bg-slate-800/30 transition-colors">
                                    <td className="p-3 font-medium text-slate-200">{s.parameter}</td>
                                    <td className="p-3 text-center text-slate-400 font-mono text-sm">{s.currentValue}</td>
                                    <td className="p-3 text-center text-orange-400 font-bold font-mono text-sm">{s.newValue}</td>
                                    <td className="p-3 text-center">
                                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${s.confidence > 0.8 ? 'bg-emerald-500/20 text-emerald-400' :
                                            s.confidence > 0.5 ? 'bg-amber-500/20 text-amber-400' :
                                                'bg-slate-500/20 text-slate-400'
                                            }`}>
                                            {(s.confidence * 100).toFixed(0)}%
                                        </span>
                                    </td>
                                </tr>
                                {s.reasons.length > 0 && (
                                    <tr className="bg-slate-900/50">
                                        <td colSpan={4} className="p-3 pt-0">
                                            <div className="pl-4 border-l-2 border-orange-500/30 space-y-1">
                                                {s.reasons.map((reason, ridx) => (
                                                    <p key={ridx} className="text-xs text-slate-400 italic">
                                                        • {reason}
                                                    </p>
                                                ))}
                                            </div>
                                        </td>
                                    </tr>
                                )}
                                {s.coaching && (
                                    <tr className="bg-orange-900/10">
                                        <td colSpan={4} className="p-3 pt-0">
                                            <div className="mt-2 p-2 rounded bg-orange-500/10 border border-orange-500/20">
                                                <span className="text-[10px] font-black text-orange-400 uppercase block mb-1">Coaching Note</span>
                                                <p className="text-sm text-orange-200">{s.coaching}</p>
                                            </div>
                                        </td>
                                    </tr>
                                )}
                            </React.Fragment>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

export default SuggestionsDisplay_ACC;
