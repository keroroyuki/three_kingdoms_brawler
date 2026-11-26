/* ============================================================
 * 敌人：10 种行为模式 + 精英词缀
 * 坐标同样是脚底中心；飞行单位自行在绘制时上浮。
 * ============================================================ */
(function () {
    'use strict';
    var G = window.G || (window.G = {});
    var U = G.U;

    /* 近战敌人的起手参数：预警扇面必须和实际判定用同一组数字，
       否则玩家按预警躲了却还是挨打，那就是骗人。 */
    var MELEE_TELE = {
        duelist: { reach: 76, arc: 1.7, dur: 0.34 },
        brute: { reach: 96, arc: 2.1, dur: 0.62 },
        shielder: { reach: 74, arc: 1.5, dur: 0.46 }
    };

    function Enemy(defId, x, y, o) {
        o = o || {};
        var def = G.getEnemy(defId);
        this.def = def;
        this.id = def.id;

        this.x = x;
        this.y = y;
        this.vx = 0;
        this.vy = 0;
        this.w = def.w;
        this.h = def.h;
        this.radius = def.radius;

        this.hpScale = o.hpScale || 1;
        this.dmgScale = o.dmgScale || 1;
        this.speedScale = o.speedScale || 1;

        this.affix = o.affix || null;
        if (this.affix) {
            this.hpScale *= this.affix.hpMul;
            this.dmgScale *= this.affix.dmgMul;
            this.speedScale *= this.affix.speedMul;
        }

        this.maxHp = Math.round(def.hp * this.hpScale);
        this.hp = this.maxHp;
        this.damage = def.damage * this.dmgScale;

        this.speed = def.speed * this.speedScale;
        this.flying = def.flying;
        this.onGround = false;

        this.dir = -1;
        this.aim = Math.PI;
        this.time = Math.random() * 10;
        this.flash = 0;
        this.showHp = 0;
        this.dead = false;

        this.state = 'idle';
        this.stateT = 0;
        this.actionCd = Math.random() * 1.2;
        this.burstLeft = 0;
        this.burstCd = 0;
        this.burn = 0;
        this.burnDmg = 0;
        this.slow = 0;
        this.contactCd = 0;
        this.struck = false;      // 本次挥砍是否已经结算过伤害
        this.wobble = Math.random() * Math.PI * 2;
        this.homeAngle = Math.random() * Math.PI * 2;

        this.room = null;
    }

    Enemy.prototype.centerY = function () { return this.y - this.h * 0.5; };

    Enemy.prototype.setRoom = function (room) { this.room = room; };

    Enemy.prototype.hurt = function (dmg, fromX, isSkill) {
        if (this.dead) return false;

        // 盾卫正面减伤
        if (this.id === 'shielder' && fromX !== undefined) {
            var fromRight = fromX > this.x;
            var facingRight = this.dir > 0;
            if (fromRight === facingRight && !isSkill) dmg *= 0.3;
        }

        this.hp -= dmg;
        this.flash = 1;
        this.showHp = 3.2;

        if (this.hp <= 0) {
            this.die();
            return true;
        }
        return false;
    };

    Enemy.prototype.knockback = function (force, dir) {
        if (this.flying) {
            this.vx += dir * force;
        } else {
            this.vx += dir * force * 0.8;
            this.vy = Math.min(this.vy, -120);
        }
    };

    Enemy.prototype.applyBurn = function (dmg) {
        this.burn = Math.max(this.burn, 2.4);
        this.burnDmg = Math.max(this.burnDmg, dmg * 0.25);
    };

    Enemy.prototype.applySlow = function () {
        this.slow = Math.max(this.slow, 1.8);
    };

    /* 近战兵通用位移：走向玩家，玩家站高台时会扑上去 */
    Enemy.prototype.approach = function (dt, room, ang, sp, damping) {
        this.vx = U.damp(this.vx, Math.cos(ang) * sp, damping, dt);
        this.physics(dt, room);

        // 只会在地面走的近战兵，遇到高台就干瞪眼——补一个起跳
        var p = room && room.player;
        if (p && this.onGround && p.y < this.y - 40 &&
            Math.abs(p.x - this.x) < 150 && Math.random() < dt * 2.4) {
            this.vy = -880;
            this.vx = Math.cos(ang) * sp * 1.5;
        }
    };

    /* 挥砍判定：扇形，和玩家的近战用同一套几何 */
    Enemy.prototype.slash = function (room, player, reach, arc, mul) {
        var cx = this.x, cy = this.centerY();
        var dx = player.x - cx, dy = (player.y - 26) - cy;
        var d = Math.sqrt(dx * dx + dy * dy);
        var a = Math.atan2(dy, dx);
        var diff = Math.atan2(Math.sin(a - this.aim), Math.cos(a - this.aim));

        // 弧光：命中与否都画，玩家才能读出这一刀砍到哪
        G.FX.ring(cx + Math.cos(this.aim) * reach * 0.45,
            cy + Math.sin(this.aim) * reach * 0.45,
            8, reach * 0.75, this.def.color2, 0.24, 3);

        var hit = d <= reach + 16 && Math.abs(diff) <= arc * 0.5 + 0.22;
        if (hit && !player.dead) {
            if (player.hurt(this.damage * (mul || 1), cx)) {
                G.FX.burst(player.x, player.y - 26, this.def.color, 8, 170,
                    { life: 0.32, size: 2.4 });
                G.FX.shake(4);
            }
        }
        G.Audio.play('swing');
        return hit;
    };

    Enemy.prototype.die = function () {
        if (this.dead) return;
        this.dead = true;
        var c = this.affix ? this.affix.color : this.def.color;
        G.FX.burst(this.x, this.centerY(), c, this.affix ? 24 : 14, 240, {
            life: 0.6, size: this.affix ? 3.4 : 2.4, grav: 300, square: true
        });
        G.FX.ring(this.x, this.centerY(), 4, this.affix ? 52 : 32, this.def.color2, 0.32, 2);
        G.Audio.play('explode', false);
        G.FX.shake(this.affix ? 6 : 2.5);

        if (this.room) this.room.onEnemyDeath(this);
    };

    /* ---------------- AI ---------------- */
    Enemy.prototype.update = function (dt, player, room) {
        if (this.dead) return;
        this.time += dt;
        this.flash = Math.max(0, this.flash - dt * 5);
        this.showHp = Math.max(0, this.showHp - dt);
        this.contactCd -= dt;
        this.actionCd -= dt;
        this.slow = Math.max(0, this.slow - dt);

        if (this.burn > 0) {
            this.burn -= dt;
            this.hp -= this.burnDmg * dt;
            if (Math.random() < dt * 12) {
                G.FX.particle({
                    x: this.x + U.jitter(10), y: this.centerY() + U.jitter(10),
                    vx: U.jitter(20), vy: -40 - Math.random() * 40,
                    life: 0.4, size: 2, color: '#ff8a3d', grav: -30
                });
            }
            if (this.hp <= 0) { this.die(); return; }
        }

        var speedMul = this.slow > 0 ? 0.65 : 1;
        if (room && room.enemySlow) speedMul *= (1 - room.enemySlow);

        var px = player.x;
        var py = player.y - 26;
        var dx = px - this.x;
        var dy = py - this.centerY();
        var dist = Math.sqrt(dx * dx + dy * dy) || 1;
        var angToPlayer = Math.atan2(dy, dx);

        this.dir = dx >= 0 ? 1 : -1;

        var sp = this.speed * speedMul;

        switch (this.def.behavior) {
            case 'chaser': {
                // 蜂群：直线追击，带摆动
                this.wobble += dt * 4;
                var wob = Math.sin(this.wobble) * 0.5;
                this.vx = U.damp(this.vx, Math.cos(angToPlayer + wob) * sp, 6, dt);
                this.vy = U.damp(this.vy, Math.sin(angToPlayer + wob) * sp, 6, dt);
                this.x += this.vx * dt;
                this.y += this.vy * dt;
                break;
            }
            case 'shooter': {
                if (dist < 165) {
                    this.vx = U.damp(this.vx, -Math.cos(angToPlayer) * sp, 8, dt);
                } else if (dist > 330) {
                    this.vx = U.damp(this.vx, Math.cos(angToPlayer) * sp, 8, dt);
                } else {
                    this.vx = U.damp(this.vx, 0, 10, dt);
                    // 侧向游走
                    this.vx += Math.sin(this.time * 1.4) * sp * 0.5 * dt * 10;
                }
                this.physics(dt, room);
                this.aim = angToPlayer;
                if (this.actionCd <= 0 && dist < 460) {
                    this.actionCd = 1.55;
                    this.fireAt(angToPlayer, 300, this.damage, '#3d7bff', '#8ff9ff');
                    G.Audio.play('shoot', 1);
                }
                break;
            }
            case 'rusher': {
                this.stateT -= dt;
                if (this.state === 'idle') {
                    this.vx = U.damp(this.vx, Math.cos(angToPlayer) * sp, 8, dt);
                    this.physics(dt, room);
                    if (dist < 300 && this.stateT <= 0) {
                        this.state = 'windup';
                        this.stateT = 0.42;
                        G.FX.ring(this.x, this.centerY(), 6, 30, '#ff8a3d', 0.3, 2);
                    }
                } else if (this.state === 'windup') {
                    this.vx = U.damp(this.vx, 0, 12, dt);
                    this.physics(dt, room);
                    if (this.stateT <= 0) {
                        this.state = 'charge';
                        this.stateT = 0.7;
                        this.vx = Math.cos(angToPlayer) * sp * 2.9;
                        this.vy = Math.sin(angToPlayer) * sp * 1.2 - 90;
                        G.Audio.play('dash');
                    }
                } else if (this.state === 'charge') {
                    this.vx *= Math.pow(0.995, dt * 60);
                    this.physics(dt, room);
                    if (this.stateT <= 0) { this.state = 'idle'; this.stateT = 0.9; }
                }
                break;
            }
            case 'turret': {
                this.aim = U.angleLerp(this.aim, angToPlayer, Math.min(1, dt * 4));
                this.physics(dt, room);
                if (this.actionCd <= 0 && dist < 520) {
                    this.actionCd = 2.3;
                    this.burstLeft = 3;
                    this.burstCd = 0;
                }
                if (this.burstLeft > 0) {
                    this.burstCd -= dt;
                    if (this.burstCd <= 0) {
                        this.burstCd = 0.13;
                        this.burstLeft--;
                        this.fireAt(this.aim + U.jitter(0.07), 330, this.damage, '#a86bff', '#ff8ac4');
                        G.Audio.play('shoot', 2);
                    }
                }
                break;
            }
            case 'bomber': {
                this.wobble += dt * 6;
                var ba = angToPlayer + Math.sin(this.wobble) * 0.35;
                this.vx = U.damp(this.vx, Math.cos(ba) * sp, 5, dt);
                this.vy = U.damp(this.vy, Math.sin(ba) * sp, 5, dt);
                this.x += this.vx * dt;
                this.y += this.vy * dt;
                if (dist < 46) this.explode();
                break;
            }
            case 'sniper': {
                this.vx = U.damp(this.vx, 0, 6, dt);
                this.physics(dt, room);
                this.aim = angToPlayer;
                this.stateT -= dt;
                if (this.state === 'idle' && this.actionCd <= 0 && dist < 620) {
                    this.state = 'aim';
                    this.stateT = 1.15;
                } else if (this.state === 'aim' && this.stateT <= 0) {
                    this.state = 'idle';
                    this.actionCd = 2.4;
                    this.fireAt(this.aim, 760, this.damage, '#c6ff4a', '#eafff6');
                    G.Audio.play('shootHeavy');
                    G.FX.ring(this.x + Math.cos(this.aim) * 20, this.centerY() + Math.sin(this.aim) * 20, 4, 20, '#c6ff4a', 0.2, 2);
                }
                break;
            }
            case 'duelist': {
                this.stateT -= dt;
                if (this.state === 'idle') {
                    this.approach(dt, room, angToPlayer, sp, dist > 46 ? 9 : 12);
                    if (dist < 78 && this.actionCd <= 0) {
                        this.state = 'windup'; this.stateT = 0.34; this.struck = false;
                    }
                } else if (this.state === 'windup') {
                    this.vx = U.damp(this.vx, 0, 14, dt);
                    this.physics(dt, room);
                    this.aim = angToPlayer;
                    if (this.stateT <= 0) {
                        this.state = 'strike'; this.stateT = 0.2;
                        this.vx = Math.cos(angToPlayer) * sp * 2.2;
                    }
                } else if (this.state === 'strike') {
                    this.vx *= Math.pow(0.9, dt * 60);
                    this.physics(dt, room);
                    if (!this.struck) {
                        this.struck = true;
                        this.slash(room, player, 76, 1.7, 1);
                    }
                    if (this.stateT <= 0) { this.state = 'idle'; this.actionCd = 0.9; }
                }
                break;
            }
            case 'brute': {
                this.stateT -= dt;
                if (this.state === 'idle') {
                    this.approach(dt, room, angToPlayer, sp, 5);
                    if (dist < 96 && this.actionCd <= 0) {
                        this.state = 'windup'; this.stateT = 0.62; this.struck = false;
                    }
                } else if (this.state === 'windup') {
                    this.vx = U.damp(this.vx, 0, 10, dt);
                    this.physics(dt, room);
                    this.aim = angToPlayer;
                    if (this.stateT <= 0) {
                        this.state = 'strike'; this.stateT = 0.3;
                        this.vx = Math.cos(angToPlayer) * sp * 1.6;
                    }
                } else if (this.state === 'strike') {
                    this.vx *= Math.pow(0.86, dt * 60);
                    this.physics(dt, room);
                    if (!this.struck) {
                        this.struck = true;
                        this.slash(room, player, 96, 2.1, 1);
                        G.FX.shake(6);
                    }
                    if (this.stateT <= 0) { this.state = 'idle'; this.actionCd = 1.5; }
                }
                break;
            }
            case 'shielder': {
                // 盾卫不再只是走过来挨打：贴身后会用盾牌砸一下
                this.stateT -= dt;
                if (this.state === 'idle') {
                    this.approach(dt, room, angToPlayer, sp, 5);
                    if (dist < 66 && this.actionCd <= 0) {
                        this.state = 'windup'; this.stateT = 0.46; this.struck = false;
                    }
                } else if (this.state === 'windup') {
                    this.vx = U.damp(this.vx, 0, 12, dt);
                    this.physics(dt, room);
                    this.aim = angToPlayer;
                    if (this.stateT <= 0) {
                        this.state = 'strike'; this.stateT = 0.22;
                        this.vx = Math.cos(angToPlayer) * sp * 2.0;
                    }
                } else if (this.state === 'strike') {
                    this.vx *= Math.pow(0.9, dt * 60);
                    this.physics(dt, room);
                    if (!this.struck) {
                        this.struck = true;
                        this.slash(room, player, 74, 1.5, 1.35);
                    }
                    if (this.stateT <= 0) { this.state = 'idle'; this.actionCd = 1.6; }
                }
                break;
            }
            case 'orbiter': {
                this.homeAngle += dt * 0.9;
                if (this.state === 'idle') {
                    this.homeAngle = Math.atan2(this.y - py, this.x - px);
                    this.state = 'orbit';
                }
                var tx = px + Math.cos(this.homeAngle) * 200;
                var ty = py + Math.sin(this.homeAngle) * 130;
                this.x = U.damp(this.x, tx, 3, dt);
                this.y = U.damp(this.y, ty + 20, 3, dt);
                this.aim = angToPlayer;
                if (this.actionCd <= 0 && dist < 420) {
                    this.actionCd = 2.5;
                    this.burstLeft = 8;
                    this.burstCd = 0;
                }
                if (this.burstLeft > 0) {
                    this.burstCd -= dt;
                    if (this.burstCd <= 0) {
                        this.burstCd = 0.055;
                        var bi = 8 - this.burstLeft;
                        var ba2 = bi / 8 * Math.PI * 2 + this.time;
                        this.fireAt(ba2, 200, this.damage * 0.8, '#ff2f8e', '#ff8ac4');
                        this.burstLeft--;
                    }
                }
                break;
            }
            case 'jumper': {
                if (this.onGround) {
                    this.vx = U.damp(this.vx, Math.cos(angToPlayer) * sp * 1.15, 7, dt);
                    if (this.actionCd <= 0 && dist < 400) {
                        this.vy = -520;
                        this.vx = Math.cos(angToPlayer) * sp * 1.6;
                        this.actionCd = 0.8 + Math.random() * 0.5;
                    }
                }
                this.physics(dt, room);
                break;
            }
            case 'support': {
                // 远离玩家，治疗同伴
                if (dist < 260) {
                    this.vx = U.damp(this.vx, -Math.cos(angToPlayer) * sp, 4, dt);
                    this.vy = U.damp(this.vy, -Math.sin(angToPlayer) * sp, 4, dt);
                } else {
                    this.vx = U.damp(this.vx, Math.cos(angToPlayer + 1.6) * sp * 0.6, 3, dt);
                    this.vy = U.damp(this.vy, Math.sin(angToPlayer + 1.6) * sp * 0.6, 3, dt);
                }
                this.x += this.vx * dt;
                this.y += this.vy * dt;
                if (this.actionCd <= 0) {
                    this.actionCd = 2.2;
                    var best = null, bestD = 320;
                    for (var i = 0; i < room.enemies.length; i++) {
                        var en = room.enemies[i];
                        if (en === this || en.dead || en.hp >= en.maxHp) continue;
                        var d = U.dist(this.x, this.y, en.x, en.y);
                        if (d < bestD) { bestD = d; best = en; }
                    }
                    if (best) {
                        best.hp = Math.min(best.maxHp, best.hp + best.maxHp * 0.16);
                        best.showHp = 2;
                        G.FX.beam(this.x, this.centerY(), best.x, best.centerY(), '#5bff9e', 0.32, 2.4);
                        G.FX.ring(best.x, best.centerY(), 4, 22, '#5bff9e', 0.3, 2);
                        G.Audio.play('heal');
                    }
                }
                break;
            }
        }

        // 保持飞行单位在合理范围
        this.x = U.clamp(this.x, 20, 940);
        if (this.flying) {
            this.y = U.clamp(this.y, 100, 452);
            if (this.id !== 'shooter') this.vy *= Math.pow(0.96, dt * 60);
        }

        this.aimAngle = Math.atan2(py - this.centerY(), px - this.x);
    };

    Enemy.prototype.physics = function (dt, room) {
        if (this.flying) {
            this.x += this.vx * dt;
            this.y += this.vy * dt;
            return;
        }

        this.vy += 2100 * dt;
        this.vy = Math.min(this.vy, 900);

        var hw = this.w / 2;
        /* X 轴必须用「上一帧的 y」判定。
           先积分 y 再用新 y 做横向碰撞，会让整块地板（y=470 的实心平台）
           在敌人脚底刚落到 470.x 的瞬间被当成一堵墙，一帧内把人推到房间边缘。
           之前所有地面敌人一出生就贴在左墙上，只有远程兵还能隔空放枪。 */
        var prevY = this.y;
        this.x += this.vx * dt;
        this.onGround = false;

        var plats = room.platforms;
        for (var i = 0; i < plats.length; i++) {
            var p = plats[i];
            if (p.oneWay) continue;
            if (this.x + hw > p.x && this.x - hw < p.x + p.w &&
                prevY > p.y && prevY - this.h < p.y + p.h) {
                if (this.vx > 0) this.x = p.x - hw;
                else if (this.vx < 0) this.x = p.x + p.w + hw;
                this.vx = 0;
            }
        }

        // Y 轴积分与落地判定
        this.y += this.vy * dt;
        for (var j = 0; j < plats.length; j++) {
            var q = plats[j];
            if (this.x + hw <= q.x || this.x - hw >= q.x + q.w) continue;
            if (q.oneWay && this.vy < 0) continue;
            if (this.y > q.y && this.y - this.h < q.y + q.h) {
                if (this.vy >= 0) {
                    this.y = q.y;
                    this.vy = 0;
                    this.onGround = true;
                } else {
                    this.y = q.y + q.h + this.h;
                    this.vy = 0;
                }
            }
        }

        if (this.y > 470) { this.y = 470; this.vy = 0; this.onGround = true; }
        this.x = U.clamp(this.x, 26, 934);
    };

    Enemy.prototype.fireAt = function (angle, speed, dmg, color, core) {
        G.Bullets.spawn({
            x: this.x + Math.cos(angle) * (this.w * 0.5 + 6),
            y: this.centerY() + Math.sin(angle) * (this.w * 0.4 + 4),
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            damage: dmg,
            radius: this.affix ? 6 : 5,
            color: color,
            core: core,
            friendly: false,
            life: 2.6,
            shape: 'orb',
            size: 1
        });
    };

    Enemy.prototype.explode = function () {
        if (this.dead) return;
        var R = 86;
        if (this.room) {
            var p = this.room.player;
            if (p && !p.dead && U.dist(this.x, this.centerY(), p.x, p.y - 26) < R + 20) {
                p.hurt(this.damage, this.x);
            }
            // 也会伤到友军（有趣的自爆连锁）
            for (var i = 0; i < this.room.enemies.length; i++) {
                var e = this.room.enemies[i];
                if (e !== this && !e.dead && U.dist(this.x, this.centerY(), e.x, e.centerY()) < R) {
                    e.hurt(this.damage * 0.6, this.x, true);
                }
            }
        }
        G.FX.ring(this.x, this.centerY(), 8, R, '#ff4b5c', 0.45, 5);
        G.FX.ring(this.x, this.centerY(), 4, R * 0.6, '#ffc94a', 0.3, 3);
        G.FX.burst(this.x, this.centerY(), '#ff8a3d', 22, 280, { life: 0.6, size: 3 });
        G.FX.shake(8);
        this.die();
    };

    Enemy.prototype.draw = function (ctx) {
        if (this.dead) return;

        // 狙击预警线
        if (this.id === 'sniper' && this.state === 'aim') {
            var t = 1 - U.clamp(this.stateT / 1.15, 0, 1);
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = 0.15 + t * 0.45;
            ctx.strokeStyle = '#c6ff4a';
            ctx.lineWidth = 1 + t * 1.6;
            ctx.setLineDash([9, 7]);
            ctx.lineDashOffset = -this.time * 50;
            ctx.beginPath();
            ctx.moveTo(this.x, this.centerY());
            ctx.lineTo(this.x + Math.cos(this.aim) * 900, this.centerY() + Math.sin(this.aim) * 900);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.restore();
        }

        // 突袭者蓄力红圈
        if (this.state === 'windup') {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = 0.4 + Math.sin(this.time * 30) * 0.2;
            ctx.strokeStyle = '#ff8a3d';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(this.x, this.centerY(), 26, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }

        // 近战起手：红色扇面 = 这一刀会砍到的地方
        var tele = MELEE_TELE[this.id];
        if (this.state === 'windup' && tele) {
            var prog = 1 - U.clamp(this.stateT / tele.dur, 0, 1);
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.beginPath();
            ctx.moveTo(this.x, this.centerY());
            ctx.arc(this.x, this.centerY(), tele.reach,
                this.aim - tele.arc * 0.5, this.aim + tele.arc * 0.5);
            ctx.closePath();
            ctx.globalAlpha = 0.06 + prog * 0.13;
            ctx.fillStyle = '#ff3b5c';
            ctx.fill();
            ctx.globalAlpha = 0.4 + prog * 0.5;
            ctx.strokeStyle = '#ff8a3d';
            ctx.lineWidth = 1.5;
            ctx.stroke();
            ctx.restore();
        }

        G.Sprites.drawEnemy(ctx, this);

        // 治疗机光环
        if (this.id === 'healer') {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = 0.1;
            ctx.fillStyle = '#5bff9e';
            ctx.beginPath();
            ctx.arc(this.x, this.centerY(), 60, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }
    };

    G.Enemy = Enemy;
})();
