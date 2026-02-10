import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@core/components/ui/tabs";
import { Badge } from "@core/components/ui/badge";
import {
    Shield,
    Zap,
    Brain,
    History,
    Scale,
    Ghost,
    Workflow,
    Crosshair,
    Cpu
} from 'lucide-react';

const AUTOMATION_PRINCIPLES = [
    {
        id: 1,
        title: "The First Law: Sim-Agnostic Intent",
        icon: <Scale className="w-5 h-5 text-amber-500" />,
        description: "The system speaks in Universal Verbs. No command shall ever contain simulator-specific syntax or nomenclature.",
        example: { correct: "SET_PIT_FUEL", incorrect: "ACC_NAVIGATE_TO_FUEL_MENU" }
    },
    {
        id: 2,
        title: "The Second Law: Deterministic Rituals",
        icon: <Workflow className="w-5 h-5 text-blue-500" />,
        description: "Every automation action is a Ritual. It must be repeatable, predictable, and follow a strict sequence.",
        steps: ["Pre-condition check", "Action dispatch", "Verification (SAP)"]
    },
    {
        id: 3,
        title: "The Third Law: Sovereignty of the Brain",
        icon: <Brain className="w-5 h-5 text-purple-500" />,
        description: "The AutomationManager is the sole source of authority. No simulator sidecar shall ever make autonomous decisions.",
        note: "Intent must always originate from the Brain."
    },
    {
        id: 4,
        title: "The Fourth Law: Divergent Implementation",
        icon: <Cpu className="w-5 h-5 text-emerald-500" />,
        description: "Each simulator uses a different interaction method, but the Result must be identical across all platforms.",
        methods: ["Memory Injection", "SDK Broadcast", "AHK Scenarios"]
    },
    {
        id: 5,
        title: "The Fifth Law: Failsafe Execution",
        icon: <Shield className="w-5 h-5 text-rose-500" />,
        description: "If verification fails, report STATE_UNCERTAIN immediately. Better to fail safely than execute wrongly.",
    }
];

const RITUAL_LIFECYCLE = [
    { stage: "Intake", action: "Command received via AutomationManager" },
    { stage: "Capability Check", action: "Verify sim support via Manifest" },
    { stage: "Anchoring", action: "Resolve memory pointers or optical targets" },
    { stage: "Action Sequence", action: "Execute deterministic command chain" },
    { stage: "Perception Loop", action: "Verify internal state change" },
    { stage: "Acknowledgement", action: "Report final status (SAP)" }
];

export default function CodexPanel() {
    const [activeTab, setActiveTab] = useState('doctrine');

    return (
        <Card className="bg-black/40 border-white/10 backdrop-blur-xl border-dashed">
            <CardHeader className="pb-3 border-b border-white/5">
                <CardTitle className="text-xl font-black italic tracking-tighter flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <Shield className="w-6 h-6 text-game-color animate-pulse" />
                        <span>THE CATHEDRAL CODEX <span className="text-[10px] not-italic text-white/30 uppercase tracking-[0.3em] ml-2">v1.1 Sovereign</span></span>
                    </div>
                    <Badge variant="outline" className="border-game-color/30 text-game-color text-[9px] font-mono tracking-widest uppercase">Law & Lineage</Badge>
                </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
                <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                    <TabsList className="bg-white/5 w-full justify-start rounded-none border-b border-white/5 h-12 p-0 px-4">
                        <TabsTrigger value="doctrine" className="data-[state=active]:bg-white/5 data-[state=active]:text-game-color h-full rounded-none px-6 text-xs uppercase tracking-widest font-bold">Doctrine</TabsTrigger>
                        <TabsTrigger value="rituals" className="data-[state=active]:bg-white/5 data-[state=active]:text-game-color h-full rounded-none px-6 text-xs uppercase tracking-widest font-bold">Rituals</TabsTrigger>
                        <TabsTrigger value="narrative" className="data-[state=active]:bg-white/5 data-[state=active]:text-game-color h-full rounded-none px-6 text-xs uppercase tracking-widest font-bold">Narrative</TabsTrigger>
                    </TabsList>

                    <div className="p-6">
                        {/* DOCTRINE TAB */}
                        <TabsContent value="doctrine" className="mt-0 space-y-6">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {AUTOMATION_PRINCIPLES.map(law => (
                                    <div key={law.id} className="p-4 bg-white/5 rounded-lg border border-white/10 hover:border-game-color/40 transition-colors group">
                                        <div className="flex items-center gap-3 mb-3">
                                            <div className="p-2 bg-black/50 rounded border border-white/5 group-hover:border-game-color/30 transition-colors">
                                                {law.icon}
                                            </div>
                                            <h4 className="text-white text-sm font-black italic tracking-tight">{law.title}</h4>
                                        </div>
                                        <p className="text-white/60 text-xs leading-relaxed mb-4">
                                            {law.description}
                                        </p>
                                        {law.example && (
                                            <div className="bg-black/40 p-2 rounded text-[10px] font-mono space-y-1 border border-white/5">
                                                <div className="text-emerald-400">CORRECT: {law.example.correct}</div>
                                                <div className="text-rose-400">INCORRECT: {law.example.incorrect}</div>
                                            </div>
                                        )}
                                        {law.steps && (
                                            <div className="flex gap-2 flex-wrap">
                                                {law.steps.map(step => (
                                                    <Badge key={step} variant="secondary" className="bg-blue-500/10 text-blue-400 border-blue-500/20 text-[9px] uppercase">{step}</Badge>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </TabsContent>

                        {/* RITUALS TAB */}
                        <TabsContent value="rituals" className="mt-0">
                            <div className="space-y-8">
                                <div>
                                    <h3 className="text-game-color text-xs font-black tracking-widest uppercase mb-6 flex items-center gap-2">
                                        <Workflow className="w-4 h-4" />
                                        Ritual Lifecycle (RLC v1.1)
                                    </h3>
                                    <div className="relative space-y-4 before:absolute before:left-[11px] before:top-2 before:bottom-2 before:w-[1px] before:bg-white/10">
                                        {RITUAL_LIFECYCLE.map((step, idx) => (
                                            <div key={step.stage} className="relative pl-8">
                                                <div className="absolute left-0 top-1.5 w-6 h-6 bg-black border border-white/20 rounded-full flex items-center justify-center text-[10px] font-bold text-game-color z-10">
                                                    {idx + 1}
                                                </div>
                                                <div>
                                                    <div className="text-white text-[11px] font-bold uppercase tracking-wider">{step.stage}</div>
                                                    <div className="text-white/40 text-[10px] italic">{step.action}</div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                <div className="p-4 bg-emerald-500/5 border border-emerald-500/20 rounded-lg">
                                    <h4 className="text-emerald-400 text-[10px] font-black uppercase mb-2">Memory-Anchored Rituals (Phase 4)</h4>
                                    <p className="text-white/50 text-[10px] leading-relaxed italic">
                                        Memory injection is the preferred method for the "Golden Path." Optical/Input-based automation is reserved as a legacy fallback or for sims without memory-write capability.
                                    </p>
                                </div>
                            </div>
                        </TabsContent>

                        {/* NARRATIVE TAB */}
                        <TabsContent value="narrative" className="mt-0">
                            <div className="max-w-2xl mx-auto space-y-8 font-serif leading-relaxed">
                                <div className="text-center">
                                    <Badge variant="outline" className="border-white/10 text-white/30 text-[8px] uppercase tracking-[0.5em] mb-4">Chronicle of Sovereignty</Badge>
                                    <h2 className="text-2xl font-black italic text-white tracking-tighter">The Sovereign Lineage</h2>
                                </div>

                                <div className="space-y-6">
                                    <section>
                                        <h3 className="text-game-color text-xs font-bold uppercase tracking-[0.2em] mb-2 font-mono">I. The Old World</h3>
                                        <p className="text-white/70 text-sm leading-relaxed antialiased">
                                            In the beginning, there was only the Simulator Controller. It was a wilderness of AHK scripts, modular hacks, and brittle rule engines. Automation was a "surface-level" endeavor, bound to the sim's UI.
                                        </p>
                                    </section>

                                    <section>
                                        <h3 className="text-game-color text-xs font-bold uppercase tracking-[0.2em] mb-2 font-mono">II. The Transition</h3>
                                        <p className="text-white/70 text-sm leading-relaxed antialiased">
                                            The forge of doctrine began with the Universal Command Contract. We realized that for the Cathedral to be sovereign, it needed a language of its own — a set of Universal Verbs that transcended any single simulator.
                                        </p>
                                    </section>

                                    <section className="border-l-2 border-game-color/20 pl-6 py-2">
                                        <h3 className="text-game-color text-xs font-bold uppercase tracking-[0.2em] mb-2 font-mono">III. The Sovereign OS</h3>
                                        <p className="text-white/70 text-sm leading-relaxed antialiased italic">
                                            Today, the Cathedral stands as a full cockpit operating system. We moved from pixel hunting to codified state machines. From keypress hacks to direct memory injection. From scripted timers to predictive stint modeling.
                                        </p>
                                    </section>
                                </div>

                                <div className="pt-8 text-center text-[10px] text-white/20 uppercase tracking-[0.3em] border-t border-white/5">
                                    Lanterns lit. The path is golden.
                                </div>
                            </div>
                        </TabsContent>
                    </div>
                </Tabs>
            </CardContent>
        </Card>
    );
}
