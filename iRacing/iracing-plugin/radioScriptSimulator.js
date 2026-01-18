// iracing-plugin/radioScriptSimulator.js

// This module simulates the logic of iRacing's default radio scripts
// to provide diagnostic feedback to the user without needing filesystem access.

function applyScriptLogic(scriptName, context, initialState) {
    let state = {
        transmit: initialState.transmit,
        muted: new Set(initialState.muted),
        conditionsMet: new Set(),
        scriptName: scriptName,
    };

    // This logic is based on the default scripts provided.
    const logic = {
        'Launch.txt': [
            { condition: '!isDc', command: 'transmit', channel: '@allteams' },
            { condition: 'isDc', command: 'transmit', channel: '@team' },
        ],
        'StartDriving.txt': [
            { condition: 'isDc', command: 'mute', channel: '@allteams' },
            { condition: 'isQualOrRace', command: 'transmit', channel: '@drivers' },
            { condition: 'isQualOrRace', command: 'mute', channel: '@allteams' },
        ],
        'StopDriving.txt': [
            { condition: 'isDc', command: 'unmute', channel: '@allteams' },
            { condition: 'isQualOrRace', command: 'unmute', channel: '@allteams' },
        ],
        'StartSpotting.txt': [
            { command: 'transmit', channel: '@team' },
            { command: 'mute', channel: '@allteams' },
            { command: 'mute', channel: '@drivers' },
        ],
        'StopSpotting.txt': [
            { command: 'unmute', channel: '@drivers' },
            { command: 'unmute', channel: '@allteams' },
            { condition: '!isDc', command: 'transmit', channel: '@allteams' },
        ],
    };

    const rules = logic[scriptName] || [];

    for (const rule of rules) {
        let conditionMet = true;
        let conditionKey = 'none';

        if (rule.condition) {
            const isNegated = rule.condition.startsWith('!');
            conditionKey = isNegated ? rule.condition.substring(1) : rule.condition;
            
            const contextValue = !!context[conditionKey];
            conditionMet = isNegated ? !contextValue : contextValue;
        }

        if (conditionMet) {
            if (rule.condition) {
                state.conditionsMet.add(rule.condition.replace('!', 'not'));
            }

            switch (rule.command) {
                case 'transmit':
                    state.transmit = rule.channel;
                    break;
                case 'mute':
                    state.muted.add(rule.channel);
                    break;
                case 'unmute':
                    state.muted.delete(rule.channel);
                    break;
            }
        }
    }

    return {
        transmit: state.transmit,
        muted: Array.from(state.muted),
        conditionsMet: Array.from(state.conditionsMet),
        scriptName,
    };
}

export function simulateRadioEvent(eventName, context, initialState) {
    const scriptName = `${eventName}.txt`;
    return applyScriptLogic(scriptName, context, initialState);
}
