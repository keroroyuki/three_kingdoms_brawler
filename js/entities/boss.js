/* ============================================================
 * 首领：5 名魏将，各有独立攻击序列与阶段变化
 * 用「延时动作队列」描述连招，比逐帧状态机更好读。
 * ============================================================ */
(function () {
    'use strict';
    var G = window.G || (window.G = {});
    var U = G.U;

    function Boss(defId, floorIdx) {
        var def = G.getBoss(defId);
        this.def = def;
        this.id = defId;

        this.w = def.w;
        this.h = def.h;
        this.radius = def.radius;

        // 血量随层数放大
        this.maxHp = Math.round(def.hp * (1 + floorIdx * 0.38));
        this.hp = this.maxHp;

        this.x = 480;
        this.y = 470;
        this.vx = 0;
        this.vy = 0;
        this.dir = -1;

        this.time = 0;
        this.flash = 0;
        this.dead = false;

        this.state = 'intro';
        this.stateT = 1.4;
        this.phase = 1;
        this.invuln = 0;
        this.actions = [];
        this.actionCd = 2.0;
        this.beams = [];
        this.contactCd = 0;
        this.chargeT = 0;
        this.moveTarget = 480;
        this.moveCd = 0;

        this.floorIdx = floorIdx;
        this.isBoss = true;
    }

    Boss.prototype.centerY = function () { return this.y - this.h * 0.5; };

    Boss.prototype.schedule = function (t, fn) {
        this.actions.push({ t: t, fn: fn });
    };

    Boss.prototype.hurt = function (dmg, fromX, isSkill) {
        if (this.dead || this.state === 'intro' || this.invuln > 0) return false;
        this.hp -= dmg;
        this.flash = 1;
        this.showHp = 3;

        // 阶段推进
        var ratio = this.hp / this.maxHp;
        var wantPhase = ratio > 0.66 ? 1 : (ratio > 0.33 ? 2 : 3);
        if (wantPhase > this.phase && this.hp > 0) {
            this.phase = wantPhase;
            this.state = 'transition';
            this.stateT = 1.1;
            this.invuln = 1.1;
            this.actions.length = 0;
            this.chargeT = 0;
            this.vx = 0;
            G.Audio.play('boss');
            G.FX.ring(this.x, this.centerY(), 10, 220, this.def.color2, 0.9, 6);
            G.FX.flash(this.def.color, 0.4);
            G.FX.shake(14);
            // 阶段转换弹幕
            G.Bullets.radial(this.x, this.centerY(), 14, 230, {
                damage: 10, color: this.def.color, core: '#fff', friendly: false, life: 3
            });
        }

        if (this.hp <= 0) {
            this.die();
            return true;
        }
        return false;
    };

    Boss.prototype.knockback = function () { /* 首领免疫击退 */ };

    Boss.prototype.applyBurn = function () { /* 首领免疫燃烧 */ };
    Boss.prototype.applySlow = function () { /* 首领免疫减速 */ };

    Boss.prototype.die = function () {
        if (this.dead) return;
        this.dead = true;
        G.Audio.play('explode', true);
        G.Audio.play('death');
        G.FX.flash('#ffffff', 0.85);
        G.FX.shake(26);
        for (var i = 0; i < 6; i++) {
            var self = this;
            (function (k) {
                setTimeout(function () {
                    G.FX.ring(self.x + U.jitter(60), self.centerY() + U.jitter(60), 6, 90, '#ffc94a', 0.6, 4);
                    G.FX.burst(self.x + U.jitter(60), self.centerY() + U.jitter(60), '#ff8a3d', 22, 320, { life: 0.9, size: 3.6 });
                }, k * 130);
            })(i);
        }
        if (this.room) this.room.onBossDeath(this);
    };

    /* ---------------- 主循环 ---------------- */
    Boss.prototype.update = function (dt, player, room) {
        if (this.dead) return;
        this.room = room;
        this.time += dt;
        this.flash = Math.max(0, this.flash - dt * 5);
        this.invuln = Math.max(0, this.invuln - dt);
        this.contactCd -= dt;
        this.moveCd -= dt;

        // 延时动作
        for (var i = this.actions.length - 1; i >= 0; i--) {
            var a = this.actions[i];
            a.t -= dt;
            if (a.t <= 0) {
                this.actions.splice(i, 1);
                try { a.fn(); } catch (e) { }
            }
        }

        // 出场
        if (this.state === 'intro') {
            this.stateT -= dt;
            this.y = U.damp(this.y, 470, 5, dt);
            if (this.stateT <= 0) {
                this.state = 'idle';
                this.y = 470;
                G.FX.shake(16);
                G.FX.ring(this.x, this.y, 10, 160, this.def.color, 0.7, 6);
                G.Audio.play('explode', true);
            }
            return;
        }

        // 阶段转换硬直
        if (this.state === 'transition') {
            this.stateT -= dt;
            this.vx = 0;
            this.y = U.damp(this.y, 470, 8, dt);
            if (this.stateT <= 0) this.state = 'idle';
            return;
        }

        var dx = player.x - this.x;
        this.dir = dx >= 0 ? 1 : -1;
        var dist = Math.abs(dx);

        // 激光判定
        this.updateBeams(dt, player);

        // 攻击调度
        if (this.state === 'idle') {
            this.actionCd -= dt;
            this.walk(dt, player, dist);

            if (this.actionCd <= 0) {
                this.pickAttack(dist);
            }
        } else if (this.state === 'attack') {
            this.stateT -= dt;
            if (this.stateT <= 0) {
                this.state = 'idle';
                this.actionCd = Math.max(0.55, 2.3 - this.phase * 0.45);
            }
        }

        // 重力与地面
        if (this.id !== 'simayi') {
            this.vy += 2000 * dt;
            this.y += this.vy * dt;
            if (this.y >= 470) { this.y = 470; this.vy = 0; }
        } else {
            // 司马懿悬浮
            this.y = U.damp(this.y, 400 + Math.sin(this.time * 1.4) * 26, 3, dt);
        }

        this.x += this.vx * dt;
        this.x = U.clamp(this.x, 90, 870);
        if (this.chargeT > 0) {
            this.chargeT -= dt;
            if (this.x <= 92 || this.x >= 868) this.chargeT = 0;
        }

        // 接触伤害
        if (this.contactCd <= 0 && !player.dead) {
            if (U.dist(this.x, this.centerY(), player.x, player.y - 26) < this.radius + 22) {
                player.hurt(this.def.hp > 2000 ? 16 : 13, this.x);
                this.contactCd = 0.9;
            }
        }
    };

    Boss.prototype.walk = function (dt, player, dist) {
        if (this.chargeT > 0) return;

        // 缓慢跟随，保持中距离
        var want = this.id === 'xuchu' ? 120 : 190;
        var target = player.x - this.dir * want;
        if (this.id === 'simayi') {
            this.vx = U.damp(this.vx, (target - this.x) * 0.5, 2, dt);
        } else {
            var sp = (this.id === 'zhangliao' ? 130 : 70) * (1 + (this.phase - 1) * 0.2);
            if (dist > 260 && this.moveCd <= 0) {
                this.vx = U.damp(this.vx, this.dir * sp, 5, dt);
            } else {
                this.vx = U.damp(this.vx, 0, 6, dt);
            }
        }
    };

    Boss.prototype.pickAttack = function (dist) {
        var pool;
        if (this.id === 'xiahou') {
            pool = this.phase === 1 ? ['fan', 'charge'] : ['fan', 'charge', 'slam', 'ring'];
        } else if (this.id === 'zhangliao') {
            pool = this.phase === 1 ? ['cross', 'dashSlash'] : ['cross', 'dashSlash', 'beamSweep', 'ring'];
        } else if (this.id === 'xuchu') {
            pool = this.phase === 1 ? ['quake', 'charge'] : ['quake', 'summon', 'ring', 'charge'];
        } else if (this.id === 'simayi') {
            pool = this.phase === 1 ? ['blink', 'spiral'] : ['blink', 'spiral', 'beamSweep', 'summon'];
        } else {
            pool = this.phase === 1 ? ['swordWave', 'ring'] :
                (this.phase === 2 ? ['swordWave', 'summon', 'ring', 'beamSweep'] :
                    ['beamSweep', 'ring', 'swordWave', 'summon', 'charge']);
        }

        // 距离太远时优先突进类
        if (dist > 380 && (this.id === 'xiahou' || this.id === 'xuchu' || this.id === 'zhangliao')) {
            if (Math.random() < 0.6) { this.doAttack('charge'); return; }
        }

        this.doAttack(U.pick(pool));
    };

    Boss.prototype.doAttack = function (name) {
        var self = this;
        var p = this.room ? this.room.player : null;
        var ang = p ? Math.atan2(p.y - 26 - this.centerY(), p.x - this.x) : 0;
        this.state = 'attack';
        this.stateT = 1.4;
        this.attackName = name;

        switch (name) {
            case 'fan': {
                this.stateT = 1.5;
                var shots = this.phase >= 2 ? 3 : 2;
                for (var s = 0; s < shots; s++) {
                    this.schedule(s * 0.26, function () {
                        var a = p ? Math.atan2(p.y - 26 - self.centerY(), p.x - self.x) : 0;
                        G.Bullets.fan(self.x, self.centerY(), a, 5 + self.phase, 0.62, 320, {
                            damage: 11, color: self.def.color, core: '#ffffff',
                            friendly: false, life: 2.6, radius: 5
                        });
                        G.Audio.play('shoot', 2);
                    });
                }
                break;
            }
            case 'charge': {
                this.stateT = 2.1;
                this.schedule(0, function () {
                    self.vx = 0;
                    G.FX.ring(self.x, self.centerY(), 8, 46, '#ff4b5c', 0.4, 3);
                });
                this.schedule(0.62, function () {
                    self.chargeT = 0.62;
                    self.vx = self.dir * (self.id === 'xuchu' ? 620 : 780);
                    G.Audio.play('dash');
                    G.FX.shake(6);
                });
                this.schedule(1.28, function () {
                    self.vx = 0;
                    G.FX.ring(self.x, self.centerY(), 6, 70, self.def.color2, 0.4, 3);
                    if (self.phase >= 2) {
                        G.Bullets.radial(self.x, self.centerY(), 10, 250, {
                            damage: 10, color: self.def.color2, core: '#fff', friendly: false, life: 2.4
                        });
                    }
                });
                break;
            }
            case 'slam': {
                this.stateT = 2.0;
                this.schedule(0, function () {
                    self.vy = -760;
                    self.vx = self.dir * 260;
                    G.Audio.play('jump');
                });
                this.schedule(0.52, function () {
                    self.vy = 900;
                });
                this.schedule(0.86, function () {
                    self.vx = 0;
                    self.y = 470;
                    self.vy = 0;
                    G.FX.shake(18);
                    G.FX.ring(self.x, 470, 10, 200, '#ffc94a', 0.6, 6);
                    G.Audio.play('explode', true);
                    for (var k = -1; k <= 1; k += 2) {
                        for (var i = 0; i < 6; i++) {
                            G.Bullets.spawn({
                                x: self.x + k * 30, y: 452,
                                vx: k * (140 + i * 42), vy: -60 - i * 30,
                                damage: 12, radius: 7, color: '#ffc94a', core: '#fff',
                                friendly: false, life: 2.2, shape: 'orb'
                            });
                        }
                    }
                });
                break;
            }
            case 'ring': {
                this.stateT = 1.7;
                var waves = this.phase >= 2 ? 3 : 2;
                for (var w = 0; w < waves; w++) {
                    this.schedule(w * 0.34, function () {
                        G.Bullets.radial(self.x, self.centerY(), 12 + self.phase * 3, 220, {
                            damage: 10, color: self.def.color, core: '#fff',
                            friendly: false, life: 2.8, radius: 5,
                            offset: self.time * 0.4
                        });
                        G.Audio.play('shoot', 1);
                    });
                }
                break;
            }
            case 'cross': {
                this.stateT = 1.5;
                for (var c = 0; c < 3; c++) {
                    this.schedule(c * 0.3, function () {
                        var a = p ? Math.atan2(p.y - 26 - self.centerY(), p.x - self.x) : 0;
                        for (var i = -1; i <= 1; i++) {
                            G.Bullets.fan(self.x, self.centerY(), a + i * 0.32, 3, 0.34, 360, {
                                damage: 10, color: self.def.color, core: '#fff',
                                friendly: false, life: 2.4, radius: 5
                            });
                        }
                        G.Audio.play('shoot', 0);
                    });
                }
                break;
            }
            case 'dashSlash': {
                this.stateT = 2.2;
                var times = this.phase >= 2 ? 3 : 2;
                for (var d = 0; d < times; d++) {
                    this.schedule(0.18 + d * 0.46, (function (idx) {
                        return function () {
                            var side = idx % 2 === 0 ? -1 : 1;
                            self.x = U.clamp((p ? p.x : 480) + side * 210, 120, 840);
                            self.dir = -side;
                            G.FX.ring(self.x, self.centerY(), 4, 60, self.def.color2, 0.35, 4);
                            var a = p ? Math.atan2(p.y - 26 - self.centerY(), p.x - self.x) : 0;
                            G.Bullets.fan(self.x, self.centerY(), a, 4, 0.5, 400, {
                                damage: 12, color: self.def.color, core: '#fff',
                                friendly: false, life: 2.0, radius: 5
                            });
                            G.Audio.play('dash');
                        };
                    })(d));
                }
                break;
            }
            case 'beamSweep': {
                this.stateT = 2.4;
                var beamCount = this.phase >= 2 ? 3 : 2;
                for (var b = 0; b < beamCount; b++) {
                    this.schedule(0.25 + b * 0.62, (function (idx) {
                        return function () {
                            var a = p ? Math.atan2(p.y - 26 - self.centerY(), p.x - self.x) : 0;
                            a += (idx % 2 === 0 ? -0.18 : 0.18);
                            self.beams.push({
                                a: a, life: 0.55, maxLife: 0.55, width: 16,
                                hitCd: 0
                            });
                            G.Audio.play('shootHeavy');
                            G.FX.shake(5);
                        };
                    })(b));
                }
                break;
            }
            case 'summon': {
                this.stateT = 1.6;
                this.schedule(0.3, function () {
                    var n = self.phase >= 2 ? 3 : 2;
                    for (var i = 0; i < n; i++) {
                        if (self.room) {
                            self.room.spawnEnemy(self.room.floorIdx >= 8 ? 'flyer' : 'drone',
                                self.x + U.rand(-120, 120), 200, {});
                        }
                    }
                    G.FX.ring(self.x, self.centerY(), 10, 100, '#ff2f8e', 0.55, 4);
                    G.Audio.play('levelup');
                });
                break;
            }
            case 'blink': {
                this.stateT = 1.6;
                this.schedule(0.15, function () {
                    self.x = U.clamp((p ? p.x : 480) + U.rand(-260, 260), 120, 840);
                    self.y = 380;
                    G.FX.burst(self.x, self.centerY(), '#a86bff', 18, 200, { life: 0.5, size: 3 });
                    G.FX.ring(self.x, self.centerY(), 4, 60, '#ff2f8e', 0.35, 3);
                    G.Audio.play('dash');
                });
                this.schedule(0.5, function () {
                    var count = 3 + self.phase;
                    for (var i = 0; i < count; i++) {
                        var a = (p ? Math.atan2(p.y - 26 - self.centerY(), p.x - self.x) : 0) + (i - count / 2) * 0.2;
                        G.Bullets.spawn({
                            x: self.x, y: self.centerY(),
                            vx: Math.cos(a) * 260, vy: Math.sin(a) * 260,
                            damage: 10, radius: 6, color: '#a86bff', core: '#fff',
                            friendly: false, life: 3.4, homing: 0.55, shape: 'orb'
                        });
                    }
                    G.Audio.play('shoot', 2);
                });
                break;
            }
            case 'spiral': {
                this.stateT = 2.2;
                for (var sp2 = 0; sp2 < 12; sp2++) {
                    this.schedule(sp2 * 0.1, (function (idx) {
                        return function () {
                            var a = idx * 0.62 + self.time;
                            for (var arm = 0; arm < 2; arm++) {
                                G.Bullets.spawn({
                                    x: self.x, y: self.centerY(),
                                    vx: Math.cos(a + arm * Math.PI) * 200,
                                    vy: Math.sin(a + arm * Math.PI) * 200,
                                    damage: 9, radius: 5, color: '#a86bff', core: '#ffd9f0',
                                    friendly: false, life: 3.2, shape: 'orb'
                                });
                            }
                        };
                    })(sp2));
                }
                break;
            }
            case 'swordWave': {
                this.stateT = 1.8;
                for (var sw = 0; sw < 3; sw++) {
                    this.schedule(0.2 + sw * 0.32, (function (idx) {
                        return function () {
                            var a = p ? Math.atan2(p.y - 26 - self.centerY(), p.x - self.x) : 0;
                            a += (idx - 1) * 0.24;
                            for (var i = 0; i < 3; i++) {
                                G.Bullets.spawn({
                                    x: self.x + Math.cos(a) * 40, y: self.centerY() + Math.sin(a) * 40,
                                    vx: Math.cos(a + (i - 1) * 0.16) * (300 + i * 40),
                                    vy: Math.sin(a + (i - 1) * 0.16) * (300 + i * 40),
                                    damage: 14, radius: 9, color: '#ff2f8e', core: '#ffe7a8',
                                    friendly: false, life: 2.6, shape: 'shard'
                                });
                            }
                            G.Audio.play('shootHeavy');
                        };
                    })(sw));
                }
                break;
            }
        }
    };

    Boss.prototype.updateBeams = function (dt, player) {
        for (var i = this.beams.length - 1; i >= 0; i--) {
            var b = this.beams[i];
            b.life -= dt;
            b.hitCd -= dt;
            if (b.life <= 0) { this.beams.splice(i, 1); continue; }
            if (b.hitCd <= 0 && !player.dead) {
                // 点到射线距离
                var dx = Math.cos(b.a), dy = Math.sin(b.a);
                var px = player.x - this.x, py = (player.y - 26) - this.centerY();
                var proj = px * dx + py * dy;
                if (proj > 0) {
                    var perp = Math.abs(px * dy - py * dx);
                    if (perp < b.width && proj < 1100) {
                        player.hurt(18, this.x);
                        b.hitCd = 0.4;
                    }
                }
            }
        }
    };

    Boss.prototype.draw = function (ctx) {
        if (this.dead) return;

        // 激光
        if (this.beams.length) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            for (var i = 0; i < this.beams.length; i++) {
                var b = this.beams[i];
                var a = b.life / b.maxLife;
                var ex = this.x + Math.cos(b.a) * 1200;
                var ey = this.centerY() + Math.sin(b.a) * 1200;

                ctx.globalAlpha = a * 0.14;
                ctx.strokeStyle = this.def.color;
                ctx.lineWidth = b.width * 2.4;
                ctx.beginPath(); ctx.moveTo(this.x, this.centerY()); ctx.lineTo(ex, ey); ctx.stroke();

                ctx.globalAlpha = a * 0.6;
                ctx.lineWidth = b.width * 0.5;
                ctx.beginPath(); ctx.moveTo(this.x, this.centerY()); ctx.lineTo(ex, ey); ctx.stroke();

                ctx.globalAlpha = a;
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 3;
                ctx.beginPath(); ctx.moveTo(this.x, this.centerY()); ctx.lineTo(ex, ey); ctx.stroke();
            }
            ctx.restore();
        }

        // 出场/阶段转换的能量场
        if (this.state === 'intro' || this.state === 'transition') {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = 0.25 + Math.sin(this.time * 16) * 0.15;
            ctx.strokeStyle = this.def.color2;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(this.x, this.centerY(), this.radius + 34 + Math.sin(this.time * 5) * 8, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }

        G.Sprites.drawBoss(ctx, this);
    };

    G.Boss = Boss;
})();
