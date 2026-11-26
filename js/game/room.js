/* ============================================================
 * 房间：平台布局 / 敌人 / 子弹判定 / 掉落 / 交互物
 * 一屏一房间，960x540，地面 y=470，左右各留 60 宽的门口通道。
 * ============================================================ */
(function () {
    'use strict';
    var G = window.G || (window.G = {});
    var U = G.U;

    var W = 960, H = 540, FLOOR_Y = 470;

    /* ---------- 平台模板 ---------- */
    var TEMPLATES = [
        function (r) {
            return [
                { x: 66, y: 352, w: 176, h: 20 },
                { x: 718, y: 352, w: 176, h: 20 },
                // 中央高台必须从两翼跳得过去：x 与 y 都是按跳跃包络算的，别随手改
                { x: 360, y: 282, w: 200, h: 16, oneWay: true }
            ];
        },
        function (r) {
            return [
                { x: 330, y: 344, w: 300, h: 18, oneWay: true },
                { x: 120, y: 240, w: 150, h: 16, oneWay: true },
                { x: 690, y: 240, w: 150, h: 16, oneWay: true }
            ];
        },
        function (r) {
            return [
                { x: 90, y: 380, w: 150, h: 18 },
                { x: 250, y: 300, w: 130, h: 16, oneWay: true },
                { x: 400, y: 232, w: 160, h: 16, oneWay: true },
                { x: 620, y: 312, w: 150, h: 18 },
                { x: 790, y: 388, w: 110, h: 18 }
            ];
        },
        function (r) {
            return [
                { x: 180, y: 300, w: 120, h: 16, oneWay: true },
                { x: 420, y: 360, w: 120, h: 16, oneWay: true },
                { x: 660, y: 300, w: 120, h: 16, oneWay: true },
                { x: 300, y: 210, w: 110, h: 16, oneWay: true },
                { x: 550, y: 210, w: 110, h: 16, oneWay: true }
            ];
        },
        function (r) {
            return [
                { x: 120, y: 340, w: 200, h: 20 },
                { x: 640, y: 340, w: 200, h: 20 },
                { x: 340, y: 250, w: 280, h: 16, oneWay: true }
            ];
        },
        function (r) {
            // 空旷房：只留少量掩体
            return [
                { x: 140, y: 396, w: 90, h: 16, oneWay: true },
                { x: 730, y: 396, w: 90, h: 16, oneWay: true }
            ];
        }
    ];

    function Room(mapState, node, run) {
        this.map = mapState;
        this.node = node;
        this.run = run;
        this.type = node.type;
        this.floorIdx = run.floorIdx;
        this.kind = node.kind || 'combat';

        this.enemies = [];
        this.pickups = [];
        this.interactables = [];
        this.boss = null;
        this.cleared = false;
        this.clearT = 0;
        this.enterT = 0;
        this.enemySlow = run.stats ? run.stats.enemySlow : 0;
        this.hazardT = 0;
        this.traps = [];

        var seed = 9137 + node.gx * 7919 + node.gy * 104729 + this.floorIdx * 313;
        this.rng = new G.RNG(seed);

        this.platforms = [{ x: -20, y: FLOOR_Y, w: W + 40, h: 80, solid: true }];
        var tpl = this.rng.pick(TEMPLATES);
        var extra = tpl(this.rng);
        for (var i = 0; i < extra.length; i++) this.platforms.push(extra[i]);

        this.setup();
    }

    /* ---------------- 进入房间时的内容生成 ---------------- */
    Room.prototype.setup = function () {
        var run = this.run;
        var floor = G.FLOORS[this.floorIdx];
        var r = this.rng;

        // 出生点标记
        this.spawnX = 120;
        if (this.node.gx === 0) this.spawnX = 120;

        if (this.type === 'start') {
            this.cleared = true;
            return;
        }

        if (this.type === 'combat' || this.type === 'elite') {
            var count = this.type === 'elite'
                ? 3 + Math.floor(this.floorIdx / 3)
                : 3 + Math.floor(this.floorIdx / 2) + r.int(0, 1);
            count = Math.min(count, 7);

            var pool = floor.enemies;
            for (var i = 0; i < count; i++) {
                var isElite = this.type === 'elite' ? r.chance(0.72) : (this.floorIdx >= 3 && r.chance(0.16));
                var affix = isElite ? r.pick(G.AFFIXES) : null;
                var id = r.pick(pool);

                // 位置：分布在房间中，避开入口
                var ex = 260 + r.next() * 600;
                var ey = r.chance(0.35) ? r.range(150, 300) : FLOOR_Y;
                var en = new G.Enemy(id, ex, ey, {
                    // 近战化后承伤频率变高：血量与伤害的成长都比远程时代放缓
                    hpScale: 1 + this.floorIdx * 0.42,
                    dmgScale: 1 + this.floorIdx * 0.11,
                    speedScale: 1 + this.floorIdx * 0.02,
                    affix: affix
                });
                en.setRoom(this);
                en.y = en.flying ? ey : FLOOR_Y;
                this.enemies.push(en);
            }

            if (this.type === 'elite' && this.floorIdx >= 2) {
                // 精英房固定塞一只词缀怪
                var bossling = new G.Enemy(r.pick(pool), 620, FLOOR_Y, {
                    hpScale: (1 + this.floorIdx * 0.42) * 1.6,
                    dmgScale: 1 + this.floorIdx * 0.11,
                    affix: r.pick(G.AFFIXES)
                });
                bossling.setRoom(this);
                this.enemies.push(bossling);
            }
        }

        if (this.type === 'treasure') {
            this.cleared = true;
            this.interactables.push({
                kind: 'chest', x: 480, y: 470, opened: false,
                label: '开启宝箱'
            });
        }

        if (this.type === 'shop') {
            this.cleared = true;
            var shopCount = 3;
            for (var s = 0; s < shopCount; s++) {
                var it = G.rollItem(r, run.stats.luck, run.ownedItems);
                var price = Math.round(G.RARITY[it.rarity].price * (1 - run.stats.shopDiscount));
                this.interactables.push({
                    kind: 'shop', x: 250 + s * 230, y: 470,
                    item: it, price: price, sold: false,
                    label: it.name
                });
            }
        }

        if (this.type === 'boss') {
            var bid = floor.boss;
            this.boss = new G.Boss(bid, this.floorIdx);
            this.boss.x = 480;
            this.boss.y = -120;
            this.boss.room = this;
            this.bossIntro = 0.8;
        }
    };

    /* ---------------- 更新 ---------------- */
    Room.prototype.update = function (dt, player, run) {
        var i, j;
        this.enterT += dt;
        this.player = player;   // 自爆虫 / 首领召唤需要回指玩家

        // 毒雾层
        var floor = G.FLOORS[this.floorIdx];
        if (floor.hazard === 'toxic' && !this.cleared) {
            this.hazardT += dt;
            if (player.hp > 1) player.hp -= 1.6 * dt;
            if (Math.random() < dt * 14) {
                G.FX.particle({
                    x: U.rand(20, 940), y: 470, vx: U.jitter(12), vy: -12 - Math.random() * 22,
                    life: 1.4, size: 4 + Math.random() * 4, color: '#5bff9e', grav: -6, drag: 0.99
                });
            }
            if (player.hp <= 0) player.die();
        }

        // 敌人
        for (i = this.enemies.length - 1; i >= 0; i--) {
            var e = this.enemies[i];
            if (!e.dead) e.update(dt, player, this);
        }

        // 首领
        if (this.boss && !this.boss.dead) {
            if (this.boss.state === 'intro') {
                this.bossIntro -= dt;
                if (this.bossIntro <= 0) {
                    // 出场前先落地
                }
            }
            this.boss.update(dt, player, this);
        }

        // 玩家子弹 vs 敌人
        var bl = G.Bullets.list;
        for (i = bl.length - 1; i >= 0; i--) {
            var b = bl[i];
            if (b.dead || !b.friendly) continue;

            // 首领
            if (this.boss && !this.boss.dead && this.boss.state !== 'intro') {
                if (U.dist(b.x, b.y, this.boss.x, this.boss.centerY()) < this.boss.radius + b.radius) {
                    this.hitBoss(b, this.boss, player);
                    if (b.dead) continue;
                }
            }

            for (j = 0; j < this.enemies.length; j++) {
                var en = this.enemies[j];
                if (en.dead) continue;
                if (b.hitSet && b.hitSet[en.uid || (en.uid = ++Room._uid)]) continue;

                var rr = en.def.radius + b.radius;
                if (U.dist2(b.x, b.y, en.x, en.centerY()) < rr * rr) {
                    this.hitEnemy(b, en, player);
                    if (b.dead) break;
                }
            }
        }

        // 敌方子弹 vs 玩家
        if (!player.dead) {
            for (i = bl.length - 1; i >= 0; i--) {
                var eb = bl[i];
                if (eb.dead || eb.friendly) continue;
                if (U.dist2(eb.x, eb.y, player.x, player.y - 26) < Math.pow(eb.radius + 15, 2)) {
                    if (player.hurt(eb.damage, eb.x)) {
                        G.FX.burst(eb.x, eb.y, eb.color, 6, 110, { life: 0.3, size: 2 });
                        bl.splice(i, 1);
                    }
                }
            }
        }

        // 敌人接触伤害
        if (!player.dead) {
            for (i = 0; i < this.enemies.length; i++) {
                var ce = this.enemies[i];
                if (ce.dead || ce.contactCd > 0) continue;
                var touchBehaviors = { chaser: 1, rusher: 1, jumper: 1, bomber: 1 };
                if (!touchBehaviors[ce.id]) continue;
                if (U.dist2(ce.x, ce.centerY(), player.x, player.y - 26) < Math.pow(ce.def.radius + 20, 2)) {
                    if (player.hurt(ce.damage, ce.x)) {
                        ce.contactCd = 0.85;
                        if (ce.id === 'bomber') ce.explode();
                    }
                }
            }
        }

        // 拾取物
        for (i = this.pickups.length - 1; i >= 0; i--) {
            var pk = this.pickups[i];
            pk.time += dt;
            pk.life -= dt;
            if (pk.life <= 0) { this.pickups.splice(i, 1); continue; }

            var d2 = U.dist2(pk.x, pk.y, player.x, player.y - 26);
            var mag = run.stats.magnet;
            if (d2 < mag * mag) {
                var a = Math.atan2(player.y - 26 - pk.y, player.x - pk.x);
                var pull = 260 + (1 - Math.sqrt(d2) / mag) * 620;
                pk.x += Math.cos(a) * pull * dt;
                pk.y += Math.sin(a) * pull * dt;
            }

            if (d2 < 900) {
                this.collect(pk, player, run);
                this.pickups.splice(i, 1);
            }
        }

        // 清房判定
        if (!this.cleared && !this.boss) {
            var alive = false;
            for (i = 0; i < this.enemies.length; i++) {
                if (!this.enemies[i].dead) { alive = true; break; }
            }
            if (!alive) this.onClear(player, run);
        }

        // 交互物提示
        this.interactHint = null;
        for (i = 0; i < this.interactables.length; i++) {
            var ob = this.interactables[i];
            if (ob.done) continue;
            if (U.dist(ob.x, ob.y - 20, player.x, player.y - 26) < 58) {
                this.interactHint = ob;
                break;
            }
        }

        if (this.interactHint) {
            var it = this.interactHint;
            if (G.Input.pressed.KeyE || G.Input.pressed.Enter) {
                this.interact(it, player, run);
            }
        }
    };

    Room._uid = 0;

    /* 动态生成敌人：首领召唤 / 分裂词缀共用 */
    Room.prototype.spawnEnemy = function (id, x, y, o) {
        o = o || {};
        var en = new G.Enemy(id, x, y, {
            hpScale: o.hpScale || (1 + this.floorIdx * 0.42),
            dmgScale: o.dmgScale || (1 + this.floorIdx * 0.11),
            speedScale: o.speedScale || 1,
            affix: o.affix || null
        });
        en.setRoom(this);
        en.y = en.flying ? U.clamp(y, 100, 440) : FLOOR_Y;
        en.vx = U.jitter(40);
        this.enemies.push(en);
        G.FX.ring(en.x, en.centerY(), 4, 44, en.def.color, 0.32, 2);
        return en;
    };

    Room.prototype.hitEnemy = function (b, en, player) {
        var crit = b.crit;
        var dmg = b.damage;
        var killed = en.hurt(dmg, b.x);

        // 命中记录（穿透）
        if (b.pierce > 0) {
            b.hitSet = b.hitSet || {};
            b.hitSet[en.uid || (en.uid = ++Room._uid)] = true;
            b.pierce--;
        } else {
            b.dead = true;
        }

        player.hitStreak++;
        player.streakTimer = 1.2;

        G.FX.text(en.x, en.centerY() - 12, Math.round(dmg).toString(),
            crit ? '#ffc94a' : '#eafcff', crit ? 22 : 15, crit);
        G.FX.burst(b.x, b.y, crit ? '#ffc94a' : b.color, crit ? 9 : 5, 130, { life: 0.3, size: 2 });
        G.Audio.play(crit ? 'crit' : 'hit');

        if (crit) {
            G.FX.shake(3);
            G.FX.ring(b.x, b.y, 3, 24, '#ffc94a', 0.24, 2);
        }

        // 吸血
        if (player.stats.lifesteal > 0) {
            player.heal(dmg * player.stats.lifesteal);
        }

        // 燃烧 / 减速
        if (player.stats.burn) en.applyBurn(dmg);
        if (player.stats.slow) en.applySlow();

        // 连锁闪电
        if (player.stats.chain) {
            var target = null, bd = 190 * 190;
            for (var i = 0; i < this.enemies.length; i++) {
                var o = this.enemies[i];
                if (o === en || o.dead) continue;
                var dd = U.dist2(en.x, en.y, o.x, o.y);
                if (dd < bd) { bd = dd; target = o; }
            }
            if (target) {
                target.hurt(dmg * 0.45, en.x, true);
                G.FX.beam(en.x, en.centerY(), target.x, target.centerY(), '#8ff9ff', 0.14, 3);
                G.FX.burst(target.x, target.centerY(), '#8ff9ff', 5, 120, { life: 0.25, size: 2 });
            }
        }

        // 击杀爆炸
        if (killed && player.stats.explode) {
            this.explosion(en.x, en.centerY(), 92, player.finalDamage(false) * 0.9, player);
        }
    };

    /* ------------------------------------------------------------
     * 近战命中
     * 和子弹命中共用同一套反馈（伤害数字 / 吸血 / 燃烧 / 减速 / 连锁 / 击杀爆炸），
     * 但不做穿透计数——近战扇面本来就能一次扫到多个敌人。
     * ------------------------------------------------------------ */
    Room.prototype.meleeHit = function (en, dmg, player, crit) {
        // 破甲（pierce>0）无视盾卫正面减伤
        var killed = en.hurt(dmg, player.x, player.stats.pierce > 0);

        player.hitStreak++;
        player.streakTimer = 1.2;

        G.FX.text(en.x, en.centerY() - 12, Math.round(dmg).toString(),
            crit ? '#ffc94a' : '#eafcff', crit ? 21 : 15, crit);
        G.FX.burst(en.x, en.centerY(), crit ? '#ffc94a' : player.char.color2,
            crit ? 8 : 5, 150, { life: 0.28, size: 2 });
        G.Audio.play(crit ? 'crit' : 'hit');

        if (crit) {
            G.FX.shake(3);
            G.FX.ring(en.x, en.centerY(), 3, 24, '#ffc94a', 0.24, 2);
        }

        // 轻击退：不然后撤的远程兵会一直贴脸，近战找不到节奏
        if (!killed) en.knockback(player.stats.heavy ? 220 : 130, en.x > player.x ? 1 : -1);

        if (player.stats.lifesteal > 0) player.heal(dmg * player.stats.lifesteal);
        if (player.stats.burn) en.applyBurn(dmg);
        if (player.stats.slow) en.applySlow();

        if (player.stats.chain) {
            var target = null, bd = 190 * 190;
            for (var i = 0; i < this.enemies.length; i++) {
                var o = this.enemies[i];
                if (o === en || o.dead) continue;
                var dd = U.dist2(en.x, en.y, o.x, o.y);
                if (dd < bd) { bd = dd; target = o; }
            }
            if (target) {
                target.hurt(dmg * 0.45, en.x, true);
                G.FX.beam(en.x, en.centerY(), target.x, target.centerY(), '#8ff9ff', 0.14, 3);
            }
        }

        if (killed && player.stats.explode) {
            this.explosion(en.x, en.centerY(), 92, player.finalDamage(false) * 0.9, player);
        }
    };

    Room.prototype.meleeHitBoss = function (boss, dmg, player, crit) {
        boss.hurt(dmg, player.x);
        G.FX.text(boss.x + U.jitter(24), boss.centerY() - 20, Math.round(dmg).toString(),
            crit ? '#ffc94a' : '#ffd9e6', crit ? 24 : 17, crit);
        G.FX.burst(boss.x, boss.centerY(), crit ? '#ffc94a' : '#ff2f8e',
            crit ? 9 : 6, 150, { life: 0.3, size: 2.2 });
        G.Audio.play(crit ? 'crit' : 'hit');
        if (player.stats.lifesteal > 0) player.heal(dmg * player.stats.lifesteal);
    };

    Room.prototype.hitBoss = function (b, boss, player) {
        var dmg = b.damage;
        boss.hurt(dmg, b.x);
        G.FX.text(boss.x + U.jitter(24), boss.centerY() - 20, Math.round(dmg).toString(),
            b.crit ? '#ffc94a' : '#ffd9e6', b.crit ? 24 : 16, b.crit);
        G.FX.burst(b.x, b.y, b.crit ? '#ffc94a' : '#ff2f8e', 6, 140, { life: 0.3, size: 2.2 });
        G.Audio.play(b.crit ? 'crit' : 'hit');

        if (b.pierce > 0) { b.pierce--; b.hitSet = b.hitSet || {}; }
        else b.dead = true;

        if (player.stats.lifesteal > 0) player.heal(dmg * player.stats.lifesteal);
    };

    Room.prototype.explosion = function (x, y, radius, dmg, player) {
        G.FX.ring(x, y, 6, radius, '#ff8a3d', 0.4, 4);
        G.FX.burst(x, y, '#ff8a3d', 16, 240, { life: 0.5, size: 3 });
        G.Audio.play('explode');
        for (var i = 0; i < this.enemies.length; i++) {
            var e = this.enemies[i];
            if (e.dead) continue;
            if (U.dist(x, y, e.x, e.centerY()) < radius) {
                e.hurt(dmg, x, true);
            }
        }
        if (this.boss && !this.boss.dead) {
            if (U.dist(x, y, this.boss.x, this.boss.centerY()) < radius + this.boss.radius) {
                this.boss.hurt(dmg * 0.6, x);
            }
        }
    };

    Room.prototype.collect = function (pk, player, run) {
        if (pk.kind === 'coin') {
            run.coins += pk.value;
            G.Audio.play('coin');
            G.FX.text(player.x, player.y - 60, '+' + pk.value, '#ffc94a', 13);
        } else if (pk.kind === 'hp') {
            player.heal(pk.value);
            G.Audio.play('heal');
            G.FX.text(player.x, player.y - 60, '+' + pk.value + ' HP', '#5bff9e', 14);
        } else if (pk.kind === 'shield') {
            player.addShield(pk.value);
            G.Audio.play('heal');
            G.FX.text(player.x, player.y - 60, '护盾+' + pk.value, '#8ff9ff', 14);
        } else if (pk.kind === 'item') {
            run.addItem(pk.item, player);
        }
    };

    Room.prototype.onEnemyDeath = function (e) {
        var run = this.run;
        run.kills = (run.kills || 0) + 1;
        // 掉落金币
        var base = e.def.coins * (e.affix ? 2.4 : 1);
        var coins = Math.max(1, Math.round(base * (1 + this.floorIdx * 0.14)));
        var n = e.affix ? 4 : 2;
        for (var i = 0; i < n; i++) {
            this.pickups.push({
                kind: 'coin', x: e.x + U.jitter(16), y: e.centerY() + U.jitter(10),
                value: Math.max(1, Math.round(coins / n * run.stats.coinMul)),
                color: '#ffc94a', time: 0, life: 22
            });
        }

        // 血包
        if (U.chance(0.14)) {
            this.pickups.push({
                kind: 'hp', x: e.x + U.jitter(10), y: e.centerY(),
                value: 12, color: '#5bff9e', time: 0, life: 26
            });
        } else if (U.chance(0.06)) {
            this.pickups.push({
                kind: 'shield', x: e.x + U.jitter(10), y: e.centerY(),
                value: 15, color: '#8ff9ff', time: 0, life: 26
            });
        }

        // 精英掉道具
        if (e.affix) {
            var it = G.rollItem(this.rng, run.stats.luck, run.ownedItems);
            this.pickups.push({
                kind: 'item', x: e.x, y: e.centerY(), item: it,
                glyph: it.glyph, color: G.itemColor(it), time: 0, life: 60
            });
        }

        // 分裂词缀
        if (e.affix && e.affix.id === 'split') {
            for (var s = 0; s < 2; s++) {
                var child = new G.Enemy(e.id, e.x + U.jitter(30), e.y, {
                    hpScale: 0.5 + this.floorIdx * 0.2,
                    dmgScale: 0.8,
                    affix: null
                });
                child.setRoom(this);
                this.enemies.push(child);
            }
        }
    };

    Room.prototype.onBossDeath = function (boss) {
        var run = this.run;
        run.kills = (run.kills || 0) + 1;
        G.FX.shake(22);

        // 掉落物大量
        for (var i = 0; i < 14; i++) {
            this.pickups.push({
                kind: 'coin', x: boss.x + U.jitter(60), y: 440 + U.jitter(20),
                value: Math.max(2, Math.round(14 * run.stats.coinMul)), color: '#ffc94a',
                time: 0, life: 40
            });
        }
        for (var k = 0; k < 3; k++) {
            var item = G.rollItem(this.rng, run.stats.luck + 3, run.ownedItems);
            this.pickups.push({
                kind: 'item', x: boss.x + U.jitter(80), y: 420, item: item,
                glyph: item.glyph, color: G.itemColor(item), time: 0, life: 90
            });
        }

        this.cleared = true;
        this.clearT = 0;

        // 生成传送门
        this.interactables.push({
            kind: 'portal', x: 480, y: 470, label: '前往下一层', done: false
        });
    };

    Room.prototype.onClear = function (player, run) {
        this.cleared = true;
        this.clearT = 0;
        G.Audio.play('levelup');
        G.FX.ring(W / 2, 240, 40, 620, '#35f2e6', 0.9, 4);

        // 角色被动
        if (player.char.id === 'liubei') player.heal(4);
        if (run.stats.healPerRoom > 0) player.heal(run.stats.healPerRoom);

        // 清房奖励
        var bonus = Math.round((6 + this.floorIdx * 2) * run.stats.coinMul);
        this.pickups.push({
            kind: 'coin', x: W / 2, y: 300, value: bonus, color: '#ffc94a', time: 0, life: 30
        });

        // 护盾类道具恢复
        if (run.stats.shieldRegen) {
            player.shield = player.maxShield;
        }

        if (this.type === 'elite') {
            var it = G.rollItem(this.rng, run.stats.luck + 2, run.ownedItems);
            this.pickups.push({
                kind: 'item', x: W / 2 + 40, y: 320, item: it,
                glyph: it.glyph, color: G.itemColor(it), time: 0, life: 60
            });
        }
    };

    Room.prototype.interact = function (ob, player, run) {
        if (ob.kind === 'chest') {
            if (ob.opened) return;
            ob.opened = true;
            ob.done = true;
            G.Audio.play('levelup');
            var n = 1 + (U.chance(0.4) ? 1 : 0);
            for (var i = 0; i < n; i++) {
                var it = G.rollItem(this.rng, run.stats.luck + 1, run.ownedItems);
                this.pickups.push({
                    kind: 'item', x: ob.x + U.jitter(50), y: 430, item: it,
                    glyph: it.glyph, color: G.itemColor(it), time: 0, life: 60
                });
            }
            var coins = Math.round(30 * run.stats.coinMul);
            for (var j = 0; j < 4; j++) {
                this.pickups.push({
                    kind: 'coin', x: ob.x + U.jitter(40), y: 430, value: Math.round(coins / 4),
                    color: '#ffc94a', time: 0, life: 40
                });
            }
            G.FX.ring(ob.x, ob.y - 30, 8, 90, '#ffc94a', 0.6, 4);
        } else if (ob.kind === 'shop') {
            if (ob.sold) return;
            if (run.coins < ob.price) {
                G.Audio.play('deny');
                G.FX.text(ob.x, ob.y - 90, '赛博币不足', '#ff4b5c', 15);
                return;
            }
            run.coins -= ob.price;
            ob.sold = true;
            ob.done = true;
            run.addItem(ob.item, player);
            G.Audio.play('confirm');
            G.FX.ring(ob.x, ob.y - 30, 8, 80, '#ffc94a', 0.5, 3);
        } else if (ob.kind === 'portal') {
            run.nextFloor();
        }
    };

    /* ---------------- 绘制 ---------------- */
    Room.prototype.draw = function (ctx, player) {
        var floor = G.FLOORS[this.floorIdx];
        var neon = floor.bg.neon;
        var i;

        // —— 平台 ——
        for (i = 0; i < this.platforms.length; i++) {
            var p = this.platforms[i];
            if (p.y >= FLOOR_Y) continue;  // 地板由背景负责
            var g = ctx.createLinearGradient(0, p.y, 0, p.y + p.h);
            g.addColorStop(0, '#161232');
            g.addColorStop(1, '#08060f');
            ctx.fillStyle = g;
            ctx.fillRect(p.x, p.y, p.w, p.h);

            // 顶面霓虹
            ctx.globalAlpha = 0.85;
            ctx.fillStyle = neon;
            ctx.fillRect(p.x, p.y, p.w, 1.8);
            ctx.globalAlpha = 0.18;
            ctx.fillRect(p.x, p.y + 1.8, p.w, 5);
            ctx.globalAlpha = 1;

            // 两端切角
            ctx.fillStyle = U.rgba(neon, 0.5);
            ctx.fillRect(p.x, p.y, 2, p.h);
            ctx.fillRect(p.x + p.w - 2, p.y, 2, p.h);

            // 底部支撑线
            ctx.globalAlpha = 0.12;
            ctx.fillStyle = neon;
            ctx.fillRect(p.x + 8, p.y + p.h, p.w - 16, 1);
            ctx.globalAlpha = 1;
        }

        // —— 门 ——
        this.drawDoors(ctx, neon);

        // —— 交互物 ——
        for (i = 0; i < this.interactables.length; i++) {
            this.drawInteractable(ctx, this.interactables[i], neon);
        }

        // —— 拾取物 ——
        for (i = 0; i < this.pickups.length; i++) {
            G.Sprites.drawPickup(ctx, this.pickups[i]);
        }

        // —— 敌人 ——
        for (i = 0; i < this.enemies.length; i++) {
            this.enemies[i].draw(ctx);
        }

        // —— 首领 ——
        if (this.boss && !this.boss.dead) this.boss.draw(ctx);

        // —— 玩家 ——
        player.draw(ctx);

        // —— 子弹 ——
        G.Bullets.draw(ctx);

        // —— 交互提示 ——
        if (this.interactHint) {
            var ob = this.interactHint;
            var label = ob.label;
            if (ob.kind === 'shop') label = ob.item.name + '  ' + ob.price + ' 币';
            var ty = ob.y - (ob.kind === 'chest' ? 76 : 96);
            ctx.save();
            ctx.globalAlpha = 0.9;
            ctx.font = '600 13px "Noto Sans SC",sans-serif';
            ctx.textAlign = 'center';
            var tw = ctx.measureText(label).width + 30;
            G.Neon.chamferRect(ctx, ob.x - tw / 2, ty - 14, tw, 24, 5, '#0a0618', 1, 1, 0.8);
            G.Neon.text(ctx, label, ob.x, ty + 2, { size: 13, color: '#eafcff', align: 'center' });
            G.Neon.text(ctx, '[E]', ob.x, ty + 20, { size: 11, color: neon, align: 'center', weight: 700 });
            ctx.restore();
        }
    };

    Room.prototype.drawDoors = function (ctx, neon) {
        var doors = this.node.doors;
        if (!doors) return;
        var cleared = this.cleared;
        var col = cleared ? neon : '#ff4b5c';
        var alpha = cleared ? 0.55 : 0.28;

        // 左右门
        if (doors.left) this.doorFrame(ctx, 0, FLOOR_Y, 30, 130, col, alpha, true);
        if (doors.right) this.doorFrame(ctx, W - 30, FLOOR_Y, 30, 130, col, alpha, false);
        if (doors.up) this.doorFrame(ctx, W / 2 - 55, 34, 110, 26, col, alpha, false, true);
    };

    Room.prototype.doorFrame = function (ctx, x, y, w, h, color, alpha, isLeft, isTop) {
        ctx.save();
        ctx.globalAlpha = alpha;
        var g;
        if (isTop) {
            g = ctx.createLinearGradient(0, y, 0, y + h);
            g.addColorStop(0, color);
            g.addColorStop(1, U.rgba(color, 0));
            ctx.fillStyle = g;
            ctx.fillRect(x, y, w, h);
        } else {
            g = ctx.createLinearGradient(x, 0, x + w, 0);
            g.addColorStop(isLeft ? 0 : 1, color);
            g.addColorStop(isLeft ? 1 : 0, U.rgba(color, 0));
            ctx.fillStyle = g;
            ctx.fillRect(x, y - h, w, h);
        }
        ctx.restore();

        // 门框
        ctx.save();
        ctx.globalAlpha = 0.5;
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        if (!isTop) {
            var ex = isLeft ? x + w : x;
            ctx.beginPath();
            ctx.moveTo(ex, y - h); ctx.lineTo(ex, y);
            ctx.stroke();
        }
        ctx.restore();
    };

    Room.prototype.drawInteractable = function (ctx, ob, neon) {
        var t = this.enterT;

        if (ob.kind === 'chest') {
            if (ob.opened) {
                ctx.save();
                ctx.globalAlpha = 0.4;
                G.Neon.chamferRect(ctx, ob.x - 24, ob.y - 34, 48, 34, 6, '#3a2a08', 1.4, 0.6, 0.35);
                ctx.restore();
                return;
            }
            ctx.save();
            var g = ctx.createLinearGradient(0, ob.y - 40, 0, ob.y);
            g.addColorStop(0, '#3a2a08');
            g.addColorStop(1, '#140c02');
            G.Neon.chamferRect(ctx, ob.x - 26, ob.y - 36, 52, 36, 6, '#ffc94a', 2, 1, g);
            G.Neon.text(ctx, '寶', ob.x, ob.y - 10, { size: 20, color: '#ffc94a', align: 'center', glow: 10 });
            ctx.globalAlpha = 0.3 + Math.sin(t * 3) * 0.12;
            G.Neon.circle(ctx, ob.x, ob.y - 18, 34, '#ffc94a', 1.4, 1);
            ctx.restore();
        } else if (ob.kind === 'shop') {
            if (ob.sold) return;
            ctx.save();
            // 展台
            ctx.globalAlpha = 0.5;
            ctx.fillStyle = '#0a0618';
            ctx.fillRect(ob.x - 30, ob.y - 12, 60, 12);
            ctx.globalAlpha = 1;
            var c = G.itemColor(ob.item);
            G.Neon.line(ctx, ob.x - 30, ob.y - 12, ob.x + 30, ob.y - 12, c, 1.6, 0.8);

            // 悬浮道具
            var fy = ob.y - 46 + Math.sin(t * 2.4 + ob.x) * 4;
            G.Neon.chamferRect(ctx, ob.x - 18, fy - 18, 36, 36, 8, c, 2, 1, U.rgba(c, 0.14));
            G.Neon.text(ctx, ob.item.glyph, ob.x, fy + 8, { size: 22, color: c, align: 'center', glow: 12 });

            // 名称与价格
            G.Neon.text(ctx, ob.item.name, ob.x, ob.y - 26, { size: 12, color: '#cfe9ff', align: 'center' });
            G.Neon.text(ctx, ob.price + ' 币', ob.x, ob.y - 60, {
                size: 12, color: '#ffc94a', align: 'center', mono: true
            });
            ctx.restore();
        } else if (ob.kind === 'portal') {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            var pulse = 1 + Math.sin(t * 4) * 0.08;
            for (var i = 3; i >= 1; i--) {
                ctx.globalAlpha = 0.08 * i;
                ctx.strokeStyle = neon;
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.ellipse(ob.x, ob.y - 60, 30 * i * 0.5 * pulse, 54 * i * 0.5 * pulse, 0, 0, Math.PI * 2);
                ctx.stroke();
            }
            ctx.globalAlpha = 0.9;
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.ellipse(ob.x, ob.y - 60, 15 * pulse, 30 * pulse, 0, 0, Math.PI * 2);
            ctx.stroke();

            // 粒子上升
            if (Math.random() < 0.5) {
                G.FX.particle({
                    x: ob.x + U.jitter(22), y: ob.y - 10, vx: 0, vy: -60 - Math.random() * 70,
                    life: 0.9, size: 1.8, color: neon, grav: -20, drag: 1
                });
            }
            ctx.restore();
        }
    };

    Room.prototype.drawFront = function (ctx) {
        // 地板上的霓虹装饰线，覆盖在角色脚下前后
        var floor = G.FLOORS[this.floorIdx];
        ctx.save();
        ctx.globalAlpha = 0.14;
        ctx.fillStyle = floor.bg.neon;
        ctx.fillRect(0, FLOOR_Y - 1, W, 2);
        ctx.restore();
    };

    G.Room = Room;
    G.ROOM_W = W;
    G.ROOM_H = H;
    G.FLOOR_Y = FLOOR_Y;
    // 暴露模板供可达性测试用：平台一旦生成到跳不上去的高度，测试会直接失败
    G.ROOM_TEMPLATES = TEMPLATES;
})();
