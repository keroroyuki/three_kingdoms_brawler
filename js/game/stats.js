/* ============================================================
 * 属性汇总：把角色基础值 + 所有纪念品/祝福 mods 合并成一份 stats
 * 每次拿到新道具就整体重算一次，天然支持无限叠加。
 * ============================================================ */
(function () {
    'use strict';
    var G = window.G || (window.G = {});
    var U = G.U;

    var ADD_KEYS = [
        'dmgAdd', 'rateAdd', 'bulletCountAdd', 'pierceAdd', 'critAdd', 'critMul',
        'maxHpAdd', 'armorAdd', 'regenAdd', 'lifestealAdd', 'luckAdd', 'magnetAdd',
        'shieldAdd', 'dashAdd', 'orbitAdd', 'spreadAdd', 'invulnAdd', 'healPerRoom'
    ];
    var MUL_KEYS = [
        'dmgMul', 'rateMul', 'speedMul', 'moveMul', 'coinMul', 'jumpMul',
        'sizeMul', 'bossMul', 'dmgTakenMul', 'dashCdMul', 'allRound'
    ];
    var FLAG_KEYS = [
        'explode', 'chain', 'homing', 'bounce', 'burn', 'slow', 'thorns', 'revive',
        'doubleJump', 'turret', 'mapReveal', 'shopDiscount', 'extraChoice',
        'lowHpRage', 'consecutiveHit', 'slowmoOnDash', 'enemySlow', 'echoShot',
        'shieldRegen'
    ];

    G.buildStats = function (char, items) {
        var acc = {};
        ADD_KEYS.concat(MUL_KEYS, FLAG_KEYS).forEach(function (k) { acc[k] = 0; });

        (items || []).forEach(function (it) {
            var m = it && it.mods;
            if (!m) return;
            for (var k in m) {
                if (acc[k] === undefined) acc[k] = 0;
                acc[k] += m[k];
            }
        });

        var all = acc.allRound || 0;
        var w = char.weapon;

        // —— 攻击 ——
        var damage = (w.damage + acc.dmgAdd) * (1 + acc.dmgMul + all);
        damage = Math.max(1, damage);

        var fireRate = (w.fireRate + acc.rateAdd) * (1 + acc.rateMul + all);
        fireRate = U.clamp(fireRate, 0.7, 22);

        var bulletCount = Math.max(1, w.bulletCount + Math.round(acc.bulletCountAdd));

        var spread = (w.spread || 0) + acc.spreadAdd;
        // 弹道越多，默认稍微收一下总散射范围，避免手感散成一片
        if (bulletCount > 1 && !acc.spreadAdd) spread = (w.spread || 0.1) + (bulletCount - 1) * 0.055;

        // —— 近战 ——
        // 连段倍率表，决定"第几下最重"
        var combo = (w.combo || [1, 1, 1.3]).slice();
        // 刀气体积（sizeMul）顺手放大斩击范围，否则巨型弹体对近战毫无意义
        var reach = Math.max(30, (w.reach || 56) * (1 + Math.max(-0.4, acc.sizeMul) * 0.12));
        // spreadAdd 在近战里表示"斩角变大"，对应散射矩阵那类道具
        var reachArc = U.clamp((w.arc || 1.7) + acc.spreadAdd, 0.6, 3.0);
        var avgCombo = combo.reduce(function (a, b) { return a + b; }, 0) / combo.length;

        var s = {
            // 攻击
            damage: damage,
            fireRate: fireRate,
            bulletSpeed: w.bulletSpeed * (1 + acc.speedMul + all),
            bulletCount: bulletCount,
            spread: spread,
            bulletSize: (w.bulletSize || 1) * (1 + acc.sizeMul),
            pierce: Math.max(0, (w.pierce || 0) + Math.round(acc.pierceAdd)),
            crit: U.clamp(0.05 + acc.critAdd, 0, 0.95),
            critMul: 1.6 + acc.critMul,
            heavy: !!w.heavy,

            // 近战：reach 是刀刃能到多远，reachArc 是横扫黑到的角度
            reach: reach,
            reachArc: reachArc,
            combo: combo,
            swingTime: w.swingTime || 0.17,

            // 防御
            maxHp: Math.round((char.hp + acc.maxHpAdd) * (1 + all)),
            armor: Math.max(0, acc.armorAdd),
            regen: Math.max(0, acc.regenAdd),
            lifesteal: Math.max(0, acc.lifestealAdd),
            shield: Math.max(0, acc.shieldAdd),
            shieldRegen: acc.shieldRegen > 0,
            dmgTakenMul: 1 + Math.max(0, acc.dmgTakenMul),
            invulnAdd: Math.max(0, acc.invulnAdd),

            // 移动
            moveSpeed: char.speed * (1 + acc.moveMul + all),
            jump: char.jump * (1 + acc.jumpMul),
            dashCd: Math.max(0.45, 1.15 * (1 + acc.dashCdMul)),
            dashCount: 1 + Math.round(acc.dashAdd),
            doubleJump: acc.doubleJump > 0,

            // 资源
            luck: Math.max(0, acc.luckAdd),
            coinMul: 1 + Math.max(0, acc.coinMul),
            magnet: 46 + acc.magnetAdd,
            shopDiscount: U.clamp(acc.shopDiscount, 0, 0.8),

            // 特殊
            explode: acc.explode > 0,
            chain: acc.chain > 0,
            homing: Math.min(0.85, acc.homing),
            bounce: Math.max(0, Math.round(acc.bounce)),
            burn: acc.burn > 0,
            slow: acc.slow > 0,
            thorns: acc.thorns > 0,
            revive: acc.revive > 0 ? Math.round(acc.revive) : 0,
            turret: acc.turret > 0,
            mapReveal: acc.mapReveal > 0,
            extraChoice: Math.round(acc.extraChoice),
            lowHpRage: acc.lowHpRage,
            consecutiveHit: acc.consecutiveHit,
            slowmoOnDash: acc.slowmoOnDash > 0,
            enemySlow: acc.enemySlow,
            echoShot: acc.echoShot > 0,
            orbit: Math.round(acc.orbitAdd),
            healPerRoom: acc.healPerRoom,
            bossMul: acc.bossMul
        };

        // 近战 DPS 要把连段倍率算进去，否则面板会低估重刀
        s.dps = s.damage * s.fireRate * s.bulletCount * avgCombo;
        return s;
    };
})();
