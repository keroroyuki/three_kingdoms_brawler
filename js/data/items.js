/* ============================================================
 * 纪念品（可无限叠加的被动道具）与祝福（每层三选一）
 * 所有效果最终汇总为一份 stats，见 game/stats.js
 * ============================================================ */
(function () {
    'use strict';
    var G = window.G || (window.G = {});

    var RARITY = [
        { name: '普通', color: '#8ff9ff', price: 45 },
        { name: '稀有', color: '#3d7bff', price: 78 },
        { name: '史诗', color: '#a86bff', price: 126 },
        { name: '传说', color: '#ffc94a', price: 205 }
    ];

    var ITEMS = [
        /* ---------------- 攻击 ---------------- */
        { id: 'qinglong', name: '青龙芯片', glyph: '龍', rarity: 1, tag: 'attack', desc: '伤害 +12%', mods: { dmgMul: 0.12 } },
        { id: 'shemao', name: '蛇矛磨石', glyph: '矛', rarity: 1, tag: 'attack', desc: '出招速度 +12%', mods: { rateMul: 0.12 } },
        { id: 'shuanggui', name: '双股连斩', glyph: '雙', rarity: 2, tag: 'attack', desc: '连斩 +1 段，每段伤害 -6%', mods: { bulletCountAdd: 1, dmgMul: -0.06 } },
        { id: 'chuanjia', name: '破甲钉', glyph: '穿', rarity: 1, tag: 'attack', desc: '破甲 +1：无视盾卫格挡，刀气多穿 1 人', mods: { pierceAdd: 1 } },
        { id: 'cigui', name: '踏风符', glyph: '風', rarity: 0, tag: 'attack', desc: '刀气速度 +25%', mods: { speedMul: 0.25 } },
        { id: 'baoji', name: '暴击核心', glyph: '暴', rarity: 1, tag: 'attack', desc: '暴击率 +8%', mods: { critAdd: 0.08 } },
        { id: 'huixin', name: '会心篆', glyph: '會', rarity: 1, tag: 'attack', desc: '暴击伤害 +35%', mods: { critMul: 0.35 } },
        { id: 'baolie', name: '爆裂弹头', glyph: '爆', rarity: 2, tag: 'attack', desc: '击杀敌人时引发爆炸', mods: { explode: 1 } },
        { id: 'liansuo', name: '连锁雷符', glyph: '雷', rarity: 2, tag: 'attack', desc: '命中时电弧跳跃至附近敌人', mods: { chain: 1 } },
        { id: 'zhuizong', name: '追魂符', glyph: '追', rarity: 2, tag: 'attack', desc: '刀气获得追踪能力', mods: { homing: 0.4 } },
        { id: 'tantiao', name: '折光棱镜', glyph: '折', rarity: 1, tag: 'attack', desc: '刀气可折返 +1 次', mods: { bounce: 1 } },
        { id: 'juxing', name: '巨刃符', glyph: '巨', rarity: 1, tag: 'attack', desc: '刀气 +30%，斩击范围增大，伤害 +8%，出招 -5%', mods: { sizeMul: 0.3, dmgMul: 0.08, rateMul: -0.05 } },
        { id: 'sanshe', name: '横扫架势', glyph: '掃', rarity: 2, tag: 'attack', desc: '连斩 +2 段，斩角增大，伤害 -10%', mods: { bulletCountAdd: 2, spreadAdd: 0.14, dmgMul: -0.1 } },
        { id: 'lieyan', name: '烈焰附魔', glyph: '焰', rarity: 2, tag: 'attack', desc: '命中使敌人燃烧，持续掉血', mods: { burn: 1 } },
        { id: 'shuangdong', name: '霜冻附魔', glyph: '霜', rarity: 2, tag: 'attack', desc: '命中使敌人减速 35%', mods: { slow: 1 } },
        { id: 'danmu', name: '疾风连斩', glyph: '疾', rarity: 2, tag: 'attack', desc: '出招速度 +30%，伤害 -12%', mods: { rateMul: 0.3, dmgMul: -0.12 } },
        { id: 'yiji', name: '一刀两断', glyph: '斷', rarity: 2, tag: 'attack', desc: '暴击率 +15%，出招速度 -10%', mods: { critAdd: 0.15, rateMul: -0.1 } },
        { id: 'miaozhun', name: '眼疾手快', glyph: '疾', rarity: 0, tag: 'attack', desc: '暴击率 +5%，刀气速度 +15%', mods: { critAdd: 0.05, speedMul: 0.15 } },
        { id: 'xuemai', name: '血脉觉醒', glyph: '血', rarity: 2, tag: 'attack', desc: '伤害 +20%，最大生命 -15', mods: { dmgMul: 0.2, maxHpAdd: -15 } },
        { id: 'huixiang', name: '回响刃', glyph: '響', rarity: 3, tag: 'attack', desc: '每第 5 次挥击造成双倍伤害', mods: { echoShot: 1 } },

        /* ---------------- 防御 ---------------- */
        { id: 'xuantie', name: '玄铁护甲', glyph: '甲', rarity: 0, tag: 'defense', desc: '最大生命 +22', mods: { maxHpAdd: 22 } },
        { id: 'nami', name: '纳米修复', glyph: '癒', rarity: 1, tag: 'defense', desc: '每秒回复 0.6 生命', mods: { regenAdd: 0.6 } },
        { id: 'nengliang', name: '能量护盾', glyph: '盾', rarity: 1, tag: 'defense', desc: '获得 30 点护盾，每房间恢复', mods: { shieldAdd: 30, shieldRegen: 1 } },
        { id: 'jingji', name: '反伤荆棘', glyph: '棘', rarity: 1, tag: 'defense', desc: '受击时反弹伤害给敌人', mods: { thorns: 1 } },
        { id: 'shanbi', name: '闪避芯片', glyph: '閃', rarity: 1, tag: 'defense', desc: '冲刺冷却 -25%', mods: { dashCdMul: -0.25 } },
        { id: 'fuhuo', name: '复活甲', glyph: '復', rarity: 3, tag: 'defense', desc: '死亡时原地复活一次，恢复 50% 生命', mods: { revive: 1 } },
        { id: 'tuceng', name: '减伤涂层', glyph: '塗', rarity: 1, tag: 'defense', desc: '每次受到的伤害 -2', mods: { armorAdd: 2 } },
        { id: 'shengming', name: '生命核心', glyph: '命', rarity: 1, tag: 'defense', desc: '最大生命 +38，移速 -5%', mods: { maxHpAdd: 38, moveMul: -0.05 } },
        { id: 'binSi', name: '濒死协议', glyph: '危', rarity: 2, tag: 'defense', desc: '生命低于 35% 时伤害 +35%', mods: { lowHpRage: 0.35 } },
        { id: 'hudun', name: '护盾增幅', glyph: '禦', rarity: 1, tag: 'defense', desc: '护盾 +22，每房间恢复护盾', mods: { shieldAdd: 22, shieldRegen: 1 } },
        { id: 'canYing', name: '量子残影', glyph: '影', rarity: 2, tag: 'defense', desc: '受击后的无敌时间延长 0.4 秒', mods: { invulnAdd: 0.4 } },

        /* ---------------- 功能 ---------------- */
        { id: 'cili', name: '磁力线圈', glyph: '引', rarity: 0, tag: 'utility', desc: '拾取范围 +70', mods: { magnetAdd: 70 } },
        { id: 'qiandai', name: '赛博钱袋', glyph: '錢', rarity: 0, tag: 'utility', desc: '赛博币获取 +30%', mods: { coinMul: 0.3 } },
        { id: 'tongqian', name: '幸运铜钱', glyph: '運', rarity: 1, tag: 'utility', desc: '幸运 +2（提高高稀有度掉落）', mods: { luckAdd: 2 } },
        { id: 'yiti', name: '义体腿', glyph: '疾', rarity: 0, tag: 'utility', desc: '移动速度 +12%', mods: { moveMul: 0.12 } },
        { id: 'fanzhong', name: '反重力模块', glyph: '空', rarity: 2, tag: 'utility', desc: '跳跃力 +18%，解锁二段跳', mods: { jumpMul: 0.18, doubleJump: 1 } },
        { id: 'dianrong', name: '冲刺电容', glyph: '電', rarity: 1, tag: 'utility', desc: '冲刺次数 +1', mods: { dashAdd: 1 } },
        { id: 'huansu', name: '时间缓速', glyph: '緩', rarity: 3, tag: 'utility', desc: '冲刺时周围时间减慢', mods: { slowmoOnDash: 1 } },
        { id: 'weixing', name: '卫星炮', glyph: '星', rarity: 2, tag: 'utility', desc: '获得一个环绕射击的浮游炮', mods: { orbitAdd: 1 } },
        { id: 'paotai', name: '自动炮台', glyph: '台', rarity: 3, tag: 'utility', desc: '进入房间时部署一座自动炮台', mods: { turret: 1 } },
        { id: 'mujing', name: '战术目镜', glyph: '圖', rarity: 0, tag: 'utility', desc: '进入楼层时显示完整地图', mods: { mapReveal: 1 } },
        { id: 'xingshang', name: '行商令', glyph: '商', rarity: 0, tag: 'utility', desc: '商店价格 -20%', mods: { shopDiscount: 0.2 } },
        { id: 'tanlan', name: '贪婪之眼', glyph: '貪', rarity: 2, tag: 'utility', desc: '赛博币获取 +50%，但受伤 +10%', mods: { coinMul: 0.5, dmgTakenMul: 0.1 } },
        { id: 'yuxi', name: '玉玺碎片', glyph: '璽', rarity: 3, tag: 'utility', desc: '每次升级祝福多一个选项', mods: { extraChoice: 1 } },
        { id: 'jinang', name: '诸葛锦囊', glyph: '囊', rarity: 1, tag: 'utility', desc: '出招速度 +10%，暴击率 +5%', mods: { rateMul: 0.1, critAdd: 0.05 } },
        { id: 'bazhen', name: '八阵图', glyph: '陣', rarity: 3, tag: 'utility', desc: '房间内所有敌人移速 -20%', mods: { enemySlow: 0.2 } },
        { id: 'muniu', name: '木牛流马', glyph: '牛', rarity: 0, tag: 'utility', desc: '移速 +10%，拾取范围 +40', mods: { moveMul: 0.1, magnetAdd: 40 } },
        { id: 'liannu', name: '连弩机匣', glyph: '弩', rarity: 2, tag: 'utility', desc: '连续命中同一目标时伤害递增（最多 +40%）', mods: { consecutiveHit: 0.08 } },
        { id: 'pojun', name: '破军', glyph: '軍', rarity: 2, tag: 'utility', desc: '对首领伤害 +30%', mods: { bossMul: 0.3 } },
        { id: 'taoyuan', name: '桃园结义', glyph: '義', rarity: 1, tag: 'utility', desc: '每清空一个房间回复 3 生命', mods: { healPerRoom: 3 } },
        { id: 'hanShi', name: '汉室气运', glyph: '漢', rarity: 3, tag: 'utility', desc: '伤害、出招、移速、生命全部 +8%', mods: { allRound: 0.08 } },
        { id: 'yiyan', name: '赛博义眼', glyph: '眼', rarity: 1, tag: 'utility', desc: '暴击率 +10%，刀气速度 +10%', mods: { critAdd: 0.1, speedMul: 0.1 } },
        { id: 'longqi', name: '龙骑兵协议', glyph: '騎', rarity: 3, tag: 'attack', desc: '连斩 +1 段，伤害 +15%，出招 -8%', mods: { bulletCountAdd: 1, dmgMul: 0.15, rateMul: -0.08 } }
    ];

    /* 每层通关的三选一祝福 */
    var BLESSINGS = [
        { id: 'b_dmg', name: '锋锐', desc: '伤害 +18%', mods: { dmgMul: 0.18 }, glyph: '鋒' },
        { id: 'b_rate', name: '疾风', desc: '出招速度 +18%', mods: { rateMul: 0.18 }, glyph: '疾' },
        { id: 'b_hp', name: '铁躯', desc: '最大生命 +28 并回满', mods: { maxHpAdd: 28, fullHeal: 1 }, glyph: '軀' },
        { id: 'b_crit', name: '会心', desc: '暴击率 +10%，暴击伤害 +20%', mods: { critAdd: 0.1, critMul: 0.2 }, glyph: '心' },
        { id: 'b_speed', name: '疾行', desc: '移速 +12%', mods: { moveMul: 0.12 }, glyph: '行' },
        { id: 'b_shield', name: '护罩', desc: '护盾 +35，每房间恢复', mods: { shieldAdd: 35, shieldRegen: 1 }, glyph: '罩' },
        { id: 'b_lifesteal', name: '嗜血', desc: '吸血 +3%', mods: { lifestealAdd: 0.03 }, glyph: '噬' },
        { id: 'b_luck', name: '天运', desc: '幸运 +3', mods: { luckAdd: 3 }, glyph: '運' },
        { id: 'b_coin', name: '财源', desc: '金币获取 +30%', mods: { coinMul: 0.3 }, glyph: '財' },
        { id: 'b_pierce', name: '破甲', desc: '破甲 +1：无视格挡，刀气多穿 1 人', mods: { pierceAdd: 1 }, glyph: '貫' },
        { id: 'b_bullet', name: '连斩', desc: '连斩 +1 段，伤害 -8%', mods: { bulletCountAdd: 1, dmgMul: -0.08 }, glyph: '分' },
        { id: 'b_regen', name: '长生', desc: '每秒回复 1 生命', mods: { regenAdd: 1 }, glyph: '生' },
        { id: 'b_boss', name: '斩将', desc: '对首领伤害 +25%', mods: { bossMul: 0.25 }, glyph: '斬' },
        { id: 'b_magnet', name: '聚宝', desc: '拾取范围 +60', mods: { magnetAdd: 60 }, glyph: '寶' },
        { id: 'b_echo', name: '回响', desc: '每第 5 次挥击双倍伤害', mods: { echoShot: 1 }, glyph: '響' },
        { id: 'b_burn', name: '焚天', desc: '命中使敌人燃烧', mods: { burn: 1 }, glyph: '焚' },
        { id: 'b_chain', name: '雷法', desc: '命中时电弧跳跃', mods: { chain: 1 }, glyph: '雷' },
        { id: 'b_homing', name: '追魂', desc: '刀气追踪敌人', mods: { homing: 0.45 }, glyph: '魂' }
    ];

    var byId = {};
    ITEMS.forEach(function (it) { byId[it.id] = it; });
    BLESSINGS.forEach(function (b) { byId[b.id] = b; });

    G.RARITY = RARITY;
    G.ITEMS = ITEMS;
    G.BLESSINGS = BLESSINGS;
    G.getItem = function (id) { return byId[id]; };
    G.itemColor = function (it) { return RARITY[it.rarity || 0].color; };

    /* 按稀有度 + 幸运抽一个道具（不含已获得的） */
    G.rollItem = function (rng, luck, owned, allowDup) {
        var pool = [];
        for (var i = 0; i < ITEMS.length; i++) {
            var it = ITEMS[i];
            if (!allowDup && owned && owned[it.id]) continue;
            var r = it.rarity;
            var w = [58, 27, 11, 3][r] || 10;
            // 幸运把权重往高稀有度推
            w *= Math.pow(1 + (luck || 0) * 0.11, r);
            pool.push({ item: it, weight: w });
        }
        if (!pool.length) pool = ITEMS.map(function (it) { return { item: it, weight: 1 }; });
        return rng.weighted(pool).item;
    };

    G.rollBlessings = function (rng, count, owned) {
        var pool = BLESSINGS.slice();
        rng.shuffle(pool);
        return pool.slice(0, count);
    };
})();
