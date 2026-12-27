import { forecast } from './campaign.js';
import { attack, canDrawStratagem, drawStratagem, endFactionTurn, transfer } from './actions.js';
import { chooseAiActionForLevel, chooseStratagemAttack } from './ai.js';
function reinforcedCityIds(before, after, faction) {
    return Object.values(after.cities).filter((city)=>city.owner === faction && city.troops === before.cities[city.id].troops + 1).map((city)=>city.id).sort();
}
export async function runAiRoundUntilPlayer(state, observer = ()=>{}, aiLevel = 'normal', random = Math.random) {
    let beforeTurn = state;
    let next = endFactionTurn(state);
    let factionGuard = 0;
    while(next.status === 'playing' && next.turnFaction !== next.playerFaction && factionGuard < 3){
        const actingFaction = next.turnFaction;
        await observer({
            type: 'turn-start',
            faction: actingFaction,
            beforeState: beforeTurn,
            state: next,
            reinforcedCityIds: reinforcedCityIds(beforeTurn, next, actingFaction)
        });
        while(next.status === 'playing'){
            const decision = next.stratagemAttackAvailable ? chooseStratagemAttack(next) : next.actionsRemaining > 0 ? chooseAiActionForLevel(next, aiLevel) : undefined;
            const favorableAttack = decision?.mode === 'attack' && forecast(next.cities[decision.originCityId], next.cities[decision.targetCityId], decision.troops).wins;
            if (!favorableAttack && canDrawStratagem(next)) {
                const beforeState = next;
                const result = drawStratagem(beforeState, undefined, random);
                next = result.state;
                await observer({
                    type: 'stratagem',
                    faction: actingFaction,
                    beforeState,
                    ...result
                });
                continue;
            }
            if (!decision) break;
            const beforeState = next;
            const result = decision.mode === 'attack' ? attack(next, decision) : transfer(next, decision);
            next = result.state;
            await observer({
                type: 'action',
                faction: actingFaction,
                beforeState,
                state: next,
                decision,
                message: result.message
            });
        }
        if (next.status === 'playing') {
            beforeTurn = next;
            next = endFactionTurn(next);
        }
        factionGuard += 1;
    }
    return next;
}
