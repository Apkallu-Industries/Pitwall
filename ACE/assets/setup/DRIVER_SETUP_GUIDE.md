# 🏎️ Driver Setup Guide

> **How to use the Setup Audit Agent to fix handling issues**

This guide walks you through the setup audit loop—from pre-race baseline to post-session diagnosis. No coding required. Just follow the dropdowns and let the agent do the rest.

---

## Before You Drive

### Step 1: Tell Us About the Session

Fill in these fields before your first practice run:

| Field | What to Enter | Example |
|-------|---------------|---------|
| **Track** | Circuit name | Spa-Francorchamps |
| **Track Type** | Select all that apply | ☑ High-speed ☑ Long straights ☑ Elevation |
| **Surface** | Grip level | Normal |
| **Kerbs** | Aggressiveness | High |
| **Car** | Model/class | GT3 |
| **Weather** | Ambient & track temp | 18°C / 24°C |
| **Tyres** | Compound | Medium |

**What you'll get back:**
- ✅ Baseline setup changes (wing, ARB, bias, pressures)
- ✅ Practice checklist (what to look for on track)
- ✅ Target pressures to verify after your outlap

---

## During Practice

### Step 2: Run Laps & Note Issues

While driving, pay attention to **where** and **when** the car misbehaves:

| Question | Your Options |
|----------|--------------|
| **What's happening?** | Understeer / Oversteer / Braking instability / Traction loss |
| **Where in the corner?** | Entry / Mid-corner / Exit |
| **What's the throttle doing?** | Off / Trailing / Partial / Full / On brakes |
| **How bad is it?** | Slight / Moderate / Massive / Undriveable |
| **Which corners?** | La Source, Les Combes, etc. |

### Corner Phase Cheat Sheet

```
ENTRY           MID-CORNER          EXIT
├─ Braking      ├─ Apex             ├─ Throttle application
├─ Turn-in      ├─ Holding line     ├─ Unwinding steering
├─ Trail-brake  └─ Minimum speed    └─ Full power
```

**Tip:** If you're not sure which phase, ask yourself:
- *Am I still slowing down?* → Entry
- *Am I at minimum speed?* → Mid-corner
- *Am I accelerating?* → Exit

---

## After Practice

### Step 3: Report Your Feedback

Use the dropdown menus to describe what happened:

#### Example: Entry Understeer

| Field | Your Selection |
|-------|----------------|
| **Issue** | Understeer |
| **Severity** | Massive |
| **Phase** | Corner entry |
| **Throttle** | Off throttle |
| **Corners** | La Source, Les Combes |

#### Example: Exit Oversteer

| Field | Your Selection |
|-------|----------------|
| **Issue** | Oversteer |
| **Severity** | Moderate |
| **Phase** | Corner exit |
| **Throttle** | Full throttle |
| **Corners** | T17 (Sunset Bend) |

### Step 4: Review the Diagnosis

The agent will show you:

1. **What it found** — Signals from your feedback + telemetry
2. **Recommended changes** — Small, testable adjustments
3. **Why** — Rationale tied to the flowchart logic
4. **Test plan** — How many laps and what to check
5. **Revert plan** — Original values if things get worse

#### Example Output

```
DIAGNOSIS
─────────────────────────────────────────────────────
Signal              Finding
─────────────────────────────────────────────────────
Driver feedback     Entry understeer, Massive severity
Brake bias          52.5% → Forward bias causing push
Diff coast          35% → High lock limiting rotation
Front ARB           6 → Stiff front resisting turn-in
Front pressure      2.10 bar → Above target window

RECOMMENDED CHANGES
─────────────────────────────────────────────────────
#  System       Change              Phase    Why
─────────────────────────────────────────────────────
1  Brakes       Bias −0.3%          Entry    Ease trail push
2  Differential Coast −2%           Entry    Unlock rotation
3  Suspension   Front ARB −1        Entry    Improve bite
4  Tyres        Front −0.05 bar     Entry    Restore grip

TEST PLAN
─────────────────────────────────────────────────────
• Apply changes incrementally
• 3 laps to validate
• Check La Source and Les Combes min speed
• Target: +2-3 kph vs baseline

REVERT PLAN (if things get worse)
─────────────────────────────────────────────────────
Brakes bias     → 52.5%
Diff coast      → 35%
Front ARB       → 6
Front pressure  → 2.10 bar
```

---

## Common Issues & What to Select

### "The front washes out when I turn in"
- **Issue:** Understeer
- **Phase:** Corner entry
- **Throttle:** Off throttle or On brakes

### "The rear steps out when I apply throttle"
- **Issue:** Oversteer
- **Phase:** Corner exit
- **Throttle:** Full throttle

### "The car snaps when I lift off the throttle"
- **Issue:** Oversteer (or Snap oversteer)
- **Phase:** Corner entry or Mid-corner
- **Throttle:** Off throttle

### "I can't stop the car in a straight line"
- **Issue:** Braking instability
- **Phase:** Braking zone
- **Throttle:** On brakes

### "The rear wheels spin when I accelerate"
- **Issue:** Traction loss
- **Phase:** Corner exit
- **Throttle:** Full throttle

### "The car pushes in the middle of the corner"
- **Issue:** Understeer (or Mid-corner push)
- **Phase:** Mid-corner (apex)
- **Throttle:** Trailing throttle or Partial throttle

---

## Severity Guide

| Severity | What It Means | Expected Changes |
|----------|---------------|------------------|
| **Slight** | Noticeable but manageable | 1-2 small adjustments |
| **Moderate** | Affecting lap times | 2-3 adjustments |
| **Massive** | Difficult to drive | 3-4 adjustments |
| **Undriveable** | Can't complete a lap safely | 4-5 adjustments, multiple systems |

---

## Golden Rules

1. **One issue at a time** — Focus on the biggest problem first
2. **Trust the changes** — They're small and reversible
3. **Run the test plan** — Don't skip validation laps
4. **Use the revert plan** — If things get worse, roll back immediately
5. **Log everything** — Your feedback improves the system for everyone

---

## Quick Reference: Change Sizes

The agent will never recommend changes bigger than these:

| Adjustment | Typical Change |
|------------|----------------|
| Tyre pressure | ±0.05 to ±0.10 bar |
| Camber | ±0.1° to ±0.2° |
| Toe | ±0.02° to ±0.05° |
| ARB | ±1 to ±2 clicks |
| Brake bias | ±0.3% to ±0.5% |
| Diff coast/power | ±2% to ±4% |

**Why small changes?** So you can feel what each adjustment does. Big changes mask what's actually helping.

---

## FAQ

### Q: What if I have multiple issues?
Start with the most severe one. Fix that, then re-assess. Often, fixing one issue improves others.

### Q: What if the recommended changes don't help?
1. Revert to baseline using the revert plan
2. Re-submit feedback with updated observations
3. The agent will try a different branch of the flowchart

### Q: Can I request a specific change?
Yes, but the agent will warn you if it conflicts with the diagnosis. Trust the flowchart—it's based on proven methodology.

### Q: Where does this data go?
All session data is logged in your **Driver Logbook** under the Setup Audit section. You can review past sessions and see what worked.

---

## 📁 Driver Logbook

Every setup audit is saved as a traceable artifact in your Driver Logbook. The logbook organizes your setup history by track and car, so you can quickly find what worked (and what didn't) for any combination.

### Folder Structure

Your audit cards are stored in a clean, hierarchical structure:

```
/DriverLogbook
   /Spa-Francorchamps
      /911-GT3
         setup.audit.001.json    ← First audit at Spa in the 911
         setup.audit.002.json    ← Second audit
         setup.audit.003.json    ← Third audit
      /Ferrari-488-GT3
         setup.audit.001.json
   /Nürburgring-Nordschleife
      /Porsche-991-GT3-R
         setup.audit.001.json
```

### What's in an Audit Card?

Each audit card contains:

| Field | Description |
|-------|-------------|
| **ID** | Unique identifier (e.g., `postSession_Spa_911-GT3_1734567890123`) |
| **Timestamp** | When the audit was created |
| **Track / Car** | Circuit and vehicle combo |
| **Weather** | Conditions at time of audit |
| **Inputs** | Your feedback (severity, phase, throttle state) |
| **Diagnosis** | What the agent found wrong |
| **Recommended Changes** | Specific adjustments with magnitudes |
| **Test Plan** | How to validate the changes |
| **Revert Plan** | Original values if things go wrong |
| **Source** | Flowchart branch and rule reference |

### Accessing the Logbook

1. **From the sidebar:** Click "Setup Logbook" in the navigation
2. **Filter by track/car:** Use the dropdowns to narrow down
3. **Expand a card:** Click to see full details
4. **Mark as applied:** Track which changes you've implemented
5. **Add notes:** Record your observations after testing

### Logbook Actions

| Action | What It Does |
|--------|--------------|
| ✓ Apply | Mark a card's recommendations as implemented |
| ↶ Revert | Mark that you rolled back changes |
| 📤 Export | Download entire logbook as JSON |
| 📝 Notes | Add driver observations to any card |

### Pro Tips

- **Before each session:** Check if you have past audits for this track/car combo
- **After applying changes:** Mark the card as "Applied" so you can track effectiveness
- **If changes don't help:** Use the revert plan and mark the card as "Reverted"
- **Export regularly:** Back up your logbook JSON before major updates

### Traceability

Every recommendation in the logbook includes:
- **Flowchart branch:** e.g., `Understeer.Entry.OffThrottle`
- **Rule reference:** e.g., `FLOWCHART_LOGIC_COMPLETE.Understeer.Entry`
- **Citation format:** `<Issue>.<Phase> → <Action> | Source: <Rule>`

This means you can always trace *why* a change was recommended.

---

## Need Help?

- **Setup concepts:** See `racing-setup-knowledge.ts` for explanations of every adjustment
- **Flowchart logic:** See `flowchart-knowledge-complete.ts` for the decision trees
- **Technical spec:** See `setup-audit-agent-spec.ts` for the full schema

---

*Last updated: December 2025*
