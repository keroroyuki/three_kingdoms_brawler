/* ============================================================
 * 敌人与首领定义
 * 行为通过 behavior 字段分派，具体 AI 在 entities/enemy.js
 * ============================================================ */
(function () {
    'use strict';
    var G = window.G || (window.G = {});

    var ENEMIES = [
        {
            id: 'drone', name: '侦察蜂', behavior: 'chaser',
            hp: 26, speed: 96, damage: 8, radius: 15, w: 30, h: 30,
            flying: true, color: '#ff2f8e', color2: '#ff8ac4', coins: 4, score: 60
        },
        {
            id: 'gunner', name: '赛博兵', behavior: 'shooter',
            hp: 40, speed: 70, damage: 9, radius: 18, w: 30, h: 48,
            flying: false, color: '#3d7bff', color2: '#8ff9ff', coins: 6, score: 90
        },
        {
            id: 'rusher', name: '突袭者', behavior: 'rusher',
            hp: 32, speed: 165, damage: 12, radius: 17, w: 30, h: 44,
            flying: false, color: '#ff8a3d', color2: '#ffc94a', coins: 5, score: 80
        },
        {
            id: 'turret', name: '哨戒炮', behavior: 'turret',
            hp: 52, speed: 0, damage: 10, radius: 20, w: 40, h: 40,
            flying: false, color: '#a86bff', color2: '#ff8ac4', coins: 8, score: 110
        },
        {
            id: 'bomber', name: '自爆虫', behavior: 'bomber',
            hp: 24, speed: 118, damage: 18, radius: 16, w: 30, h: 30,
            flying: true, color: '#ff4b5c', color2: '#ffc94a', coins: 5, score: 70
        },
        {
            id: 'sniper', name: '狙击机', behavior: 'sniper',
            hp: 44, speed: 52, damage: 16, radius: 18, w: 30, h: 46,
            flying: false, color: '#c6ff4a', color2: '#5bff9e', coins: 8, score: 120
        },
        {
            id: 'shieldman', name: '盾卫', behavior: 'shielder',
            hp: 88, speed: 58, damage: 11, radius: 21, w: 36, h: 52,
            flying: false, color: '#7c93b8', color2: '#8ff9ff', coins: 10, score: 140
        },
        {
            id: 'flyer', name: '浮游炮', behavior: 'orbiter',
            hp: 38, speed: 82, damage: 9, radius: 16, w: 32, h: 32,
            flying: true, color: '#ff2f8e', color2: '#a86bff', coins: 7, score: 100
        },
        {
            id: 'spider', name: '机械蛛', behavior: 'jumper',
            hp: 30, speed: 140, damage: 10, radius: 18, w: 44, h: 26,
            flying: false, color: '#5bff9e', color2: '#35f2e6', coins: 6, score: 85
        },
        {
            /* 近战主力：冲到脸上挥刀。起手 0.34 秒，够玩家看清并后撤 */
            id: 'duelist', name: '刀锋兵', behavior: 'duelist',
            hp: 46, speed: 128, damage: 10, radius: 18, w: 30, h: 46,
            flying: false, color: '#ff5c8a', color2: '#ffc94a', coins: 6, score: 95
        },
        {
            /* 重刀：慢、硬、一下很疼，起手 0.62 秒但扇面极大 */
            id: 'brute', name: '重甲刀兵', behavior: 'brute',
            hp: 100, speed: 58, damage: 17, radius: 24, w: 42, h: 58,
            flying: false, color: '#c86b4a', color2: '#ff8a3d', coins: 9, score: 150
        },
        {
            id: 'healer', name: '医疗机', behavior: 'support',
            hp: 42, speed: 76, damage: 6, radius: 17, w: 32, h: 34,
            flying: true, color: '#5bff9e', color2: '#c6ff4a', coins: 9, score: 130
        }
    ];

    var BOSSES = [
        {
            id: 'xiahou', name: '夏侯惇', title: '独眼 · 断岳',
            hp: 1250, radius: 40, w: 76, h: 96,
            color: '#ff4b5c', color2: '#ffc94a', glyph: '惇'
        },
        {
            id: 'zhangliao', name: '张辽', title: '八百 · 疾风',
            hp: 1500, radius: 38, w: 70, h: 92,
            color: '#3d7bff', color2: '#8ff9ff', glyph: '遼'
        },
        {
            id: 'xuchu', name: '许褚', title: '虎痴 · 铁壁',
            hp: 1850, radius: 46, w: 88, h: 104,
            color: '#ff8a3d', color2: '#ffc94a', glyph: '褚'
        },
        {
            id: 'simayi', name: '司马懿', title: '幽冥 · 算法',
            hp: 2100, radius: 38, w: 72, h: 94,
            color: '#a86bff', color2: '#ff2f8e', glyph: '懿'
        },
        {
            id: 'caocao', name: '曹操', title: '天枢 · 魏武',
            hp: 2900, radius: 46, w: 92, h: 110,
            color: '#ff2f8e', color2: '#ffc94a', glyph: '操'
        }
    ];

    var eById = {}, bById = {};
    ENEMIES.forEach(function (e) { eById[e.id] = e; });
    BOSSES.forEach(function (b) { bById[b.id] = b; });

    G.ENEMIES = ENEMIES;
    G.BOSSES = BOSSES;
    G.getEnemy = function (id) { return eById[id]; };
    G.getBoss = function (id) { return bById[id]; };

    /* 精英词缀：给普通敌人加料 */
    G.AFFIXES = [
        { id: 'frenzy', name: '狂暴', color: '#ff2f8e', hpMul: 1.0, dmgMul: 1.3, speedMul: 1.35 },
        { id: 'iron', name: '铁壁', color: '#7c93b8', hpMul: 2.2, dmgMul: 1.0, speedMul: 0.85 },
        { id: 'venom', name: '剧毒', color: '#5bff9e', hpMul: 1.2, dmgMul: 1.0, speedMul: 1.0 },
        { id: 'split', name: '分裂', color: '#a86bff', hpMul: 1.3, dmgMul: 1.0, speedMul: 1.0 }
    ];
})();
