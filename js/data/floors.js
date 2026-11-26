/* ============================================================
 * 十层深渊：每层有独立的配色、敌人组合与首领
 * 通关第 10 层即胜利。
 * ============================================================ */
(function () {
    'use strict';
    var G = window.G || (window.G = {});

    var FLOORS = [
        {
            name: '霓虹长坂坡', sub: 'NEON CHANG BAN',
            desc: '赵云七进七出的旧战场，如今插满了广告全息牌。',
            bg: { top: '#07122b', bottom: '#0a2540', neon: '#35f2e6', accent: '#ff2f8e', far: '#0c2f4d', mid: '#0a1c33' },
            enemies: ['duelist', 'drone', 'gunner'],
            rooms: 7,
            boss: 'xiahou'
        },
        {
            name: '数据荆州', sub: 'DATA JINGZHOU',
            desc: '九省通衢的服务器集群，数据流在城墙上奔涌。',
            bg: { top: '#0b0724', bottom: '#1a0b38', neon: '#a86bff', accent: '#35f2e6', far: '#221045', mid: '#140a2c' },
            enemies: ['duelist', 'drone', 'gunner', 'flyer'],
            rooms: 7,
            boss: 'xuchu'
        },
        {
            name: '电子西川', sub: 'ELECTRIC XICHUAN',
            desc: '蜀锦作坊改造成的义体工厂，机械臂昼夜不停。',
            bg: { top: '#031a18', bottom: '#07332c', neon: '#5bff9e', accent: '#ffc94a', far: '#0a3d33', mid: '#052620' },
            enemies: ['rusher', 'duelist', 'gunner', 'turret'],
            rooms: 8,
            boss: 'zhangliao'
        },
        {
            name: '铁血汉中', sub: 'IRON HANZHONG',
            desc: '定军山下的兵工厂，铁水映红了整条街。',
            bg: { top: '#1c0a08', bottom: '#33130a', neon: '#ff8a3d', accent: '#ffc94a', far: '#3d1a0c', mid: '#24100a' },
            enemies: ['rusher', 'shieldman', 'brute', 'drone'],
            rooms: 8,
            boss: 'xiahou'
        },
        {
            name: '天机白帝城', sub: 'ORACLE BAIDI',
            desc: '托孤的白帝城，如今由一台巨型预言机统治。',
            bg: { top: '#0d0f1c', bottom: '#1b2233', neon: '#8ff9ff', accent: '#ffc94a', far: '#232c42', mid: '#141a29' },
            enemies: ['duelist', 'brute', 'gunner', 'sniper'],
            rooms: 8,
            boss: 'xuchu'
        },
        {
            name: '幽冥街亭', sub: 'SPECTRAL JIETING',
            desc: '失守的街亭弥漫着绿色毒雾，机械残骸还在爬行。',
            bg: { top: '#06170f', bottom: '#0d2a18', neon: '#5bff9e', accent: '#a86bff', far: '#12331f', mid: '#0a2115' },
            enemies: ['bomber', 'spider', 'duelist', 'gunner', 'healer'],
            rooms: 9,
            boss: 'simayi',
            hazard: 'toxic'
        },
        {
            name: '量子祁山', sub: 'QUANTUM QISHAN',
            desc: '六出祁山的每一次都在这座山里同时发生。',
            bg: { top: '#070c22', bottom: '#101a3a', neon: '#3d7bff', accent: '#8ff9ff', far: '#18244d', mid: '#0d1429' },
            enemies: ['brute', 'shieldman', 'duelist', 'sniper', 'flyer'],
            rooms: 9,
            boss: 'zhangliao'
        },
        {
            name: '赛博五丈原', sub: 'CYBER WUZHANG',
            desc: '七星灯早已换成了反应堆，火光冲天。',
            bg: { top: '#1a0410', bottom: '#2d0718', neon: '#ff2f8e', accent: '#ff8a3d', far: '#3d0b21', mid: '#230713' },
            enemies: ['rusher', 'bomber', 'spider', 'brute', 'sniper'],
            rooms: 9,
            boss: 'simayi'
        },
        {
            name: '零号成都', sub: 'ZERO CHENGDU',
            desc: '蜀汉的心脏。所有义体都在这里被唤醒。',
            bg: { top: '#120a26', bottom: '#241240', neon: '#ffc94a', accent: '#a86bff', far: '#2c1850', mid: '#180d30' },
            enemies: ['drone', 'duelist', 'shieldman', 'brute', 'healer', 'turret'],
            rooms: 10,
            boss: 'zhangliao'
        },
        {
            name: '魏武铜雀台', sub: 'TOWER OF WEI',
            desc: '曹操的意识已上传至天枢，铜雀台就是他的义体。',
            bg: { top: '#1a0218', bottom: '#33051f', neon: '#ff2f8e', accent: '#ffc94a', far: '#450a27', mid: '#260a18' },
            enemies: ['bomber', 'rusher', 'brute', 'duelist', 'shieldman', 'sniper'],
            rooms: 10,
            boss: 'caocao',
            final: true
        }
    ];

    /* 修正最后一层的颜色笔误，保证数据干净 */
    FLOORS[9].bg = {
        top: '#1a0218', bottom: '#33051f', neon: '#ff2f8e',
        accent: '#ffc94a', far: '#450a27', mid: '#260a18'
    };

    G.FLOORS = FLOORS;
    G.FLOOR_COUNT = FLOORS.length;
})();
