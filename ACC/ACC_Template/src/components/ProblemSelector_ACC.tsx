import React from 'react';
import { ACC_PHASER_TO_PHASE } from '../phasing/ACCPhaserToPhase';
import { ProblemSelection, DriverFeedbackIssueType, DriverFeedbackSeverity, DriverFeedbackPhase, DriverFeedbackThrottleState } from '../../../../src/lib/aiOrchestrator';

type Props = {
    value: ProblemSelection;
    onChange: (next: ProblemSelection) => void;
    disabled?: boolean;
};

const issueOptions: DriverFeedbackIssueType[] = [
    'Understeer',
    'Mid-corner push',
    'Power-on understeer',
    'Oversteer',
    'Snap oversteer',
    'Lift-off oversteer',
    'Braking instability',
    'Traction loss'
];

const severityOptions: DriverFeedbackSeverity[] = ['Slight', 'Moderate', 'Massive', 'Undriveable'];

const phaseOptions = Object.values(ACC_PHASER_TO_PHASE);

const throttleOptions: DriverFeedbackThrottleState[] = [
    'Off throttle',
    'Trailing throttle',
    'Partial throttle',
    'Full throttle',
    'On brakes'
];

export function ProblemSelector_ACC({ value, onChange, disabled }: Props) {
    const handleChange = (field: keyof ProblemSelection, newValue: string) => {
        onChange({
            ...value,
            [field]: newValue as any,
        });
    };

    return (
        <div className="space-y-4 p-4 bg-slate-900/50 rounded-lg border border-slate-700">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Issue Type */}
                <div className="flex flex-col gap-1">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Handling Issue</label>
                    <select
                        value={value.issueType}
                        onChange={(e) => handleChange('issueType', e.target.value)}
                        disabled={disabled}
                        className="bg-slate-800 border-slate-600 text-white rounded p-2 text-sm focus:ring-2 focus:ring-orange-500 outline-none"
                    >
                        <option value="Unknown">Select Issue...</option>
                        {issueOptions.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                    </select>
                </div>

                {/* Severity */}
                <div className="flex flex-col gap-1">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Severity</label>
                    <select
                        value={value.severity}
                        onChange={(e) => handleChange('severity', e.target.value)}
                        disabled={disabled}
                        className="bg-slate-800 border-slate-600 text-white rounded p-2 text-sm focus:ring-2 focus:ring-orange-500 outline-none"
                    >
                        {severityOptions.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                    </select>
                </div>

                {/* Phase */}
                <div className="flex flex-col gap-1">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Corner Phase</label>
                    <select
                        value={value.phase}
                        onChange={(e) => handleChange('phase', e.target.value)}
                        disabled={disabled}
                        className="bg-slate-800 border-slate-600 text-white rounded p-2 text-sm focus:ring-2 focus:ring-orange-500 outline-none"
                    >
                        <option value="General">Select Phase...</option>
                        {phaseOptions.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                    </select>
                </div>

                {/* Throttle State */}
                <div className="flex flex-col gap-1">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Throttle State</label>
                    <select
                        value={value.throttleState}
                        onChange={(e) => handleChange('throttleState', e.target.value)}
                        disabled={disabled}
                        className="bg-slate-800 border-slate-600 text-white rounded p-2 text-sm focus:ring-2 focus:ring-orange-500 outline-none"
                    >
                        <option value="Unknown">Select State...</option>
                        {throttleOptions.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                    </select>
                </div>
            </div>
        </div>
    );
}

export default ProblemSelector_ACC;
