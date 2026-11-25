/* ============================================================
 * 单局流程：楼层地图 → 房间切换 → 层推进 → 祝福 → 结算
 * 房间对象按坐标缓存，回退到走过的房间时敌人/宝箱状态保留。
 * ============================================================ */
(function () {
    'use strict';
    var G = window.G || (window.G = {});
    var U = G.U;
    var N = G.Neon;
    var PAL = N.PAL;

    var META_KEY = 'neonshu_meta_v1';

    /* ---------- 元进度 ---------- */
    var Meta = {
        data: null,

        load: function () {
            if (Meta.data) return Meta.data;
            var d = { runs: 0, wins: 0, bestFloor: 0, bestTime: 0, bestKills: 0, totalKills: 0 };
            try {
                var raw = localStorage.getItem(META_KEY);
                if (raw) {
                    var o = JSON.parse(raw);
                    for (var k in d) if (o[k] !== undefined && o[k] !== null) d[k] = o[k];
                }
            } catch (e) { /* file:// 下可能被禁用，静默降级 */ }
            Meta.data = d;
            return d;
        },

        save: function () {
            try { localStorage.setItem(META_KEY, JSON.stringify(Meta.data)); } catch (e) {}
        },

        record: function (run, win) {
            var d = Meta.load();
            d.runs++;
            if (win) d.wins++;
            var reached = run.floorIdx + 1;
            if (reached > d.bestFloor) d.bestFloor = reached;
            if (win && (d.bestTime <= 0 || run.time < d.bestTime)) d.bestTime = run.time;
            if (run.kills > d.bestKills) d.bestKills = run.kills;
            d.totalKills += run.kills;
            Meta.save();
            return d;
        },

        reset: function () {
            Meta.data = { runs: 0, wins: 0, bestFloor: 0, bestTime: 0, bestKills: 0, totalKills: 0 };
            Meta.save();
        }
    };

    /* ---------- 单局 ---------- */
    function Run(charId, seed) {
        this.char = G.getChar(charId);
        this.seed = seed || G.RNG.newSeed();
        this.rng = new G.RNG((this.seed ^ 0x5f3a) >>> 0);

        this.floorIdx = 0;
        this.coins = 0;
        this.kills = 0;
        this.time = 0;
        this.lastDt = 0.016;

        this.items = [];
        this.ownedItems = {};
        this.stats = G.buildStats(this.char, this.items);

        this.player = new G.Player(this.char, this.stats);
        this.map = null;
        this.room = null;
        this.rooms = {};

        this.state = 'play';          // play | dead | win
        this.deathT = 0;
        this.doorCd = 0;
        this.busy = false;            // 层间切换中，冻结输入
        this.floorsCleared = 0;

        this.pendingFloor = -1;
        this.blessingChoices = null;
        this.vGateHint = false;

        this.startFloor(0);
    }

    /* ---------- 楼层 ---------- */
    Run.prototype.startFloor = function (idx) {
        this.floorIdx = idx;

        var seed = (this.seed + idx * 7919) >>> 0;
        var floor = G.FLOORS[idx];

        this.map = G.MapGen.generate(new G.RNG(seed), idx, floor.rooms);
        this.rooms = {};

        var p = this.player;
        p.x = 120; p.y = 470; p.vx = 0; p.vy = 0;
        p.invuln = Math.max(p.invuln, 1.2);

        this.enterRoom(this.map.start, null);

        G.Background.get(idx);                 // 预渲染背景，避免首帧卡顿
        G.Audio.Music.start(idx, 1);

        G.HUD.toast('第 ' + (idx + 1) + ' 层 · ' + floor.name, floor.bg.neon, floor.desc, '層');
    };

    Run.prototype.nextFloor = function () {
        if (this.busy || this.state !== 'play') return;
        this.busy = true;
        this.floorsCleared = this.floorIdx + 1;

        G.Audio.play('levelup');
        G.FX.flash('#ffffff', 0.45);

        if (this.floorIdx + 1 >= G.FLOOR_COUNT) {
            this.finish(true);
            return;
        }

        this.pendingFloor = this.floorIdx + 1;
        var n = 3 + (this.stats.extraChoice || 0);
        this.blessingChoices = G.rollBlessings(this.rng, n, this.ownedItems);

        if (G.Screens) G.Screens.openBlessing(this);
        else this.beginNextFloor();
    };

    Run.prototype.beginNextFloor = function () {
        var idx = this.pendingFloor;
        this.pendingFloor = -1;
        this.blessingChoices = null;
        this.busy = false;
        if (idx >= 0) this.startFloor(idx);
    };

    /* ---------- 房间 ---------- */
    Run.prototype.enterRoom = function (node, fromDir) {
        var key = node.gx + ',' + node.gy;
        var room = this.rooms[key];

        if (!room) {
            room = new G.Room(this.map, node, this);
            this.rooms[key] = room;
        }

        node.visited = true;
        this.room = room;
        room.player = this.player;
        this.doorCd = 0.55;
        this.vGateHint = false;

        G.Bullets.clear();
        G.FX.reset();

        var p = this.player;
        p.vx = 0; p.vy = 0; p.y = 470;

        if (fromDir === 'left') p.x = 904;          // 从左门出 → 从新房间右门进
        else if (fromDir === 'right') p.x = 56;     // 从右门出 → 从新房间左门进
        else if (fromDir === 'up' || fromDir === 'down') p.x = 480;
        else p.x = 120;

        p.invuln = Math.max(p.invuln, 0.55);

        if (room.type === 'boss') {
            G.Audio.play('boss');
            G.Audio.Music.setIntensity(1.8);
            G.HUD.toast('首领 · ' + room.boss.def.name, room.boss.def.color, room.boss.def.title, '將');
        } else if (room.type === 'shop') {
            G.Audio.Music.setIntensity(0.7);
            G.HUD.toast('赛博黑市', PAL.gold, '走近商品按 E 购买', '市');
        } else if (room.type === 'treasure') {
            G.Audio.Music.setIntensity(0.8);
            G.HUD.toast('遗物箱', PAL.lime, '按 E 开启', '寶');
        } else if (room.type === 'elite') {
            G.Audio.Music.setIntensity(1.3);
        } else {
            G.Audio.Music.setIntensity(1);
        }
    };

    Run.prototype.goThrough = function (dir) {
        var node = this.room && this.room.node;
        if (!node || !node.neighbors) return false;
        var nb = node.neighbors[dir];
        if (!nb) return false;

        G.Audio.play('door');
        this.enterRoom(nb, dir);
        return true;
    };

    Run.prototype.checkTransition = function (dt) {
        if (this.doorCd > 0) { this.doorCd -= dt; return; }
        if (this.busy || this.state !== 'play') return;

        var room = this.room;
        var node = room.node;
        var p = this.player;

        // 左右门：仅清房后可通行
        if (room.cleared) {
            if (p.x < 34 && node.neighbors.left) { this.goThrough('left'); return; }
            if (p.x > 926 && node.neighbors.right) { this.goThrough('right'); return; }
        }

        // 纵向通道：地面中央的传送环，按 E 通行
        var up = node.neighbors.up, down = node.neighbors.down;
        if (up || down) {
            var near = Math.abs(p.x - 480) < 46 && p.y > 440;
            this.vGateHint = near && !room.interactHint;
            if (this.vGateHint && G.Input.pressed.KeyE) {
                this.goThrough(up ? 'up' : 'down');
            }
        } else {
            this.vGateHint = false;
        }
    };

    /* ---------- 道具与属性 ---------- */
    Run.prototype.rebuildStats = function () {
        this.stats = G.buildStats(this.char, this.items);
        if (this.player) this.player.refreshStats(this.stats);
        if (this.room) this.room.enemySlow = this.stats.enemySlow;
    };

    Run.prototype.addItem = function (item, player) {
        if (!item) return;
        this.items.push(item);
        this.ownedItems[item.id] = (this.ownedItems[item.id] || 0) + 1;
        this.rebuildStats();

        if (item.mods && item.mods.fullHeal && player) player.hp = player.maxHp;

        G.Audio.play('levelup');
        G.HUD.toast(item.name, G.itemColor(item), item.desc || '', item.glyph || '');
    };

    /* ---------- 结束 ---------- */
    Run.prototype.finish = function (win) {
        if (this.state === 'win' || this.state === 'dead') return;
        this.state = win ? 'win' : 'dead';
        this.busy = true;
        G.Meta.record(this, win);
        if (win) {
            G.FX.flash('#ffc94a', 0.7);
            G.FX.shake(18);
        }
        if (G.Screens) G.Screens.gameOver(this, win);
    };

    /* ---------- 主循环 ---------- */
    Run.prototype.update = function (dt) {
        this.time += dt;
        this.lastDt = dt;

        if (this.state !== 'play' || this.busy) {
            G.FX.update(dt);
            G.HUD.update(dt);
            return;
        }

        var p = this.player;
        var room = this.room;

        // 玩家 → 子弹 → 房间（敌人 AI + 全部碰撞判定）
        p.update(dt, room);
        G.Bullets.update(dt, room.enemies, p);
        room.player = p;
        room.update(dt, p, this);

        G.FX.update(dt);
        G.HUD.update(dt);

        this.checkTransition(dt);

        if (p.dead) {
            this.deathT += dt;
            if (this.deathT > 1.45) this.finish(false);
        }
    };

    /* ---------- 绘制 ---------- */
    Run.prototype.drawVerticalGate = function (ctx) {
        var node = this.room && this.room.node;
        if (!node || !node.neighbors) return;

        var up = node.neighbors.up, down = node.neighbors.down;
        if (!up && !down) return;

        var x = 480, y = 470;
        var col = up ? '#a86bff' : '#3d7bff';
        var t = this.time;

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (var i = 3; i >= 1; i--) {
            ctx.globalAlpha = 0.06 * i;
            ctx.strokeStyle = col;
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.ellipse(x, y - 4, 26 * i * 0.5, 9 * i * 0.72, 0, 0, Math.PI * 2);
            ctx.stroke();
        }
        ctx.globalAlpha = 0.42 + Math.sin(t * 4) * 0.16;
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(x, y - 4, 30, 11, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        if (this.vGateHint && this.room.cleared) {
            N.text(ctx, up ? '↑ 上行通道' : '↓ 下行通道', x, y - 34, {
                size: 12, color: col, align: 'center', weight: 700, glow: 6
            });
            N.text(ctx, '[E]', x, y - 18, {
                size: 10, color: '#ffffff', align: 'center', weight: 800
            });
        }
    };

    /* 只画世界，不画 HUD —— 供暂停 / 祝福 / 结算等覆盖层使用 */
    Run.prototype.drawWorld = function (ctx) {
        G.Background.draw(ctx, this.floorIdx, this.time, this.lastDt);
        if (!this.room) return;
        this.room.draw(ctx, this.player);
        this.room.drawFront(ctx);
        this.drawVerticalGate(ctx);
        G.FX.draw(ctx, 0, 0);
    };

    Run.prototype.draw = function (ctx) {
        this.drawWorld(ctx);
        if (this.room) G.HUD.draw(ctx, this);
    };

    /* ---------- 对外 ---------- */
    G.Run = Run;
    G.Meta = Meta;
})();
