/* ============================================================
 * 可选角色：蜀国阵营 4 将
 * 每人有独立的武器形态（弹道）、被动与主动技能，玩法差异明显。
 * ============================================================ */
(function () {
    'use strict';
    var G = window.G || (window.G = {});

    G.CHARACTERS = [
        {
            id: 'liubei',
            name: '刘备',
            title: '昭烈 · 双子协议',
            glyph: '備',
            color: '#ffc94a',
            color2: '#35f2e6',
            hair: '#3a2a5e',
            armor: '#1a2340',
            // 基础属性
            hp: 110,
            speed: 262,
            jump: 690,
            // 武器：左右手交替脉冲，射速快、手感稳
            weapon: {
                name: '雌雄双股 · 脉冲',
                damage: 9,
                fireRate: 5.2,
                bulletSpeed: 780,
                bulletCount: 1,
                spread: 0.035,
                bulletSize: 1,
                pierce: 0,
                alternating: true
            },
            skill: {
                id: 'rende',
                name: '仁德',
                cd: 12,
                desc: '回复 30% 生命，并获得 3 秒 50% 减伤'
            },
            passive: '每清空一个房间，回复 4 点生命',
            desc: '均衡型。射速快、容错高，适合第一次下深渊。'
        },
        {
            id: 'guanyu',
            name: '关羽',
            title: '武圣 · 青龙等离子',
            glyph: '羽',
            color: '#5bff9e',
            color2: '#ff2f8e',
            hair: '#2b1b12',
            armor: '#1c3326',
            hp: 132,
            speed: 228,
            jump: 660,
            weapon: {
                name: '青龙偃月 · 等离子',
                damage: 27,
                fireRate: 2.1,
                bulletSpeed: 680,
                bulletCount: 1,
                spread: 0.01,
                bulletSize: 2.1,
                pierce: 1,
                heavy: true
            },
            skill: {
                id: 'wusheng',
                name: '武圣',
                cd: 9,
                desc: '向前斩出一道贯穿一切的等离子刀光，造成 320% 伤害'
            },
            passive: '击杀敌人时有 20% 概率回复 2 点生命',
            desc: '重击型。单发伤害极高、自带穿透，一炮多杀。'
        },
        {
            id: 'zhangfei',
            name: '张飞',
            title: '虎痴 · 蛇矛霰射',
            glyph: '飛',
            color: '#a86bff',
            color2: '#ff8a3d',
            hair: '#1d1030',
            armor: '#2a1a44',
            hp: 155,
            speed: 240,
            jump: 700,
            weapon: {
                name: '丈八蛇矛 · 霰射',
                damage: 7,
                fireRate: 3.0,
                bulletSpeed: 640,
                bulletCount: 3,
                spread: 0.2,
                bulletSize: 1.05,
                pierce: 0,
                shotgun: true
            },
            skill: {
                id: 'paoxiao',
                name: '咆哮',
                cd: 10,
                desc: '震退周围敌人并造成 150% 伤害，之后 5 秒伤害 +40%'
            },
            passive: '生命低于 40% 时，伤害提升 25%',
            desc: '坦克型。血厚、近身霰射爆发高，越危险越强。'
        },
        {
            id: 'zhaoyun',
            name: '赵云',
            title: '龙胆 · 磁轨长枪',
            glyph: '雲',
            color: '#8ff9ff',
            color2: '#3d7bff',
            hair: '#14204a',
            armor: '#16294f',
            hp: 98,
            speed: 292,
            jump: 730,
            weapon: {
                name: '龙胆亮银 · 磁轨',
                damage: 7,
                fireRate: 7.4,
                bulletSpeed: 940,
                bulletCount: 1,
                spread: 0.055,
                bulletSize: 0.72,
                pierce: 0,
                fast: true
            },
            skill: {
                id: 'longdan',
                name: '龙胆',
                cd: 8,
                desc: '朝瞄准方向瞬闪 260 距离，期间无敌，撞到的敌人受 220% 伤害'
            },
            passive: '冲刺冷却 -25%，冲刺后 1.5 秒内射速 +25%',
            desc: '敏捷型。血薄但极快，靠走位与冲刺规避一切。'
        }
    ];

    G.getChar = function (id) {
        for (var i = 0; i < G.CHARACTERS.length; i++) {
            if (G.CHARACTERS[i].id === id) return G.CHARACTERS[i];
        }
        return G.CHARACTERS[0];
    };
})();
