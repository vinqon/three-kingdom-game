const officers = {
    wei: [
        '张辽',
        '曹仁',
        '司马懿'
    ],
    shu: [
        '赵云',
        '王平',
        '诸葛亮'
    ],
    wu: [
        '甘宁',
        '徐盛',
        '陆逊'
    ]
};
const mountain = new Set([
    'hanzhong',
    'yongan',
    'zitong',
    'ba',
    'wuling'
]);
const water = new Set([
    'xiangyang',
    'jiangling',
    'jianye',
    'chaisang',
    'wujun',
    'guangling',
    'kuaiji',
    'lujiang',
    'yuzhang'
]);
export const UNIT_SIZE = 100;
export function terrainOf(id) {
    return mountain.has(id) ? '山地' : water.has(id) ? '水乡' : '平原';
}
export function campaign(state, demonstration = false) {
    const next = structuredClone(state);
    for (const [index, city] of Object.values(next.cities).entries()){
        const wall = city.capitalOf ? 2 : 1;
        city.garrison = {
            wall,
            morale: 0,
            role: index % 3
        };
    }
    if (demonstration) {
        next.cities.jiangling.troops = 7;
        next.cities.xiangyang.troops = 4;
        next.cities.jiangling.garrison.role = 0;
    }
    return next;
}
export function officer(city) {
    const role = city.garrison?.role ?? 0;
    return officers[city.owner][role] + ' · ' + [
        '骁勇',
        '坚守',
        '谋略'
    ][role];
}
export function forecast(origin, target, troops) {
    const a = origin.garrison, d = target.garrison;
    const terrain = terrainOf(target.id);
    const terrainBonus = d && terrain !== '平原' ? 1 : 0;
    const match = a && d ? (a.role - d.role + 3) % 3 : 0;
    const attackBonus = (a?.morale ?? 0) + (match === 1 ? 2 : 0);
    const defenseBonus = (d?.morale ?? 0) + (match === 2 ? 2 : 0) + (d?.wall ?? 0) + terrainBonus;
    const offense = troops + attackBonus;
    const defense = target.troops + defenseBonus;
    const wins = offense > defense;
    const remaining = Math.min(wins ? troops : target.troops, Math.max(1, Math.abs(offense - defense)));
    return {
        wins,
        remaining,
        offense,
        defense,
        terrain,
        terrainBonus,
        match,
        attackBonus,
        defenseBonus
    };
}
