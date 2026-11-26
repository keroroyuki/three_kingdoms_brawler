/* ============================================================
 * 玩家：平台物理 + 八向瞄准射击 + 冲刺 + 角色技能
 * 坐标 (x, y) 为脚底中心，碰撞盒以脚底向上展开。
 * ============================================================ */
(function () {
    'use strict';
    var G = window.G || (window.G = {});
    var U = G.U;

    var GRAVITY = 2450;
    var MAX_FALL = 1150;
    var ACCEL_GROUND = 3200;
    var ACCEL_AIR = 1900;
    var FRICTION = 2800;
    var COYOTE = 0.1;
    var JUMP_BUFFER = 0.13;

    function Player(char, stats) {
        this.char = char;
        this.stats = stats;

        this.w = 22;
        this.h = 54;

        this.x = 120;
        this.y = 470;
        this.vx = 0;
        this.vy = 0;

        this.facing = 1;
        this.dir = 1;
        this.onGround = false;
        this.wasGround = false;

        this.maxHp = stats.maxHp;
        this.hp = stats.maxHp;
        this.shield = stats.shield;
        this.maxShield = stats.shield;

        this.aimAngle = 0;
        this.coyote = 0;
        this.jumpBuf = 0;
        this.jumpsLeft = 1 + (stats.doubleJump ? 1 : 0);

        this.dashT = 0;
        this.dashCd = 0;
        this.dashLeft = stats.dashCount;
        this.dashDir = 1;
        this.dashTrail = [];

        this.fireCd = 0;
        this.muzzle = 0;          // 挥击瞬间的刃光（沿用旧字段名，绘制层按它计算亮度）
        this.shotIndex = 0;
        this.altSide = 1;

        // —— 近战挥击状态 ——
        this.swingT = 0;          // 判定剩余时间
        this.swingDur = 0;        // 本次挥击总时长
        this.swingA = 0;          // 挥击中心角
        this.swingArc = 1.7;      // 扇面弧度
        this.swingReach = 56;     // 刀刃长度
        this.swingMul = 1;        // 连段倍率
        this.swingDir = 1;        // 挥向：+1 顺劈 / -1 逆劈，连段交替
        this.swingTag = 0;        // 本次挥击的命中标记版本，保证同一敌人只吃一下
        this.swingStep = 0;
        this.combo = 0;
        this.comboT = 0;
        this.swingWave = false;
        this.swingEcho = false;

        this.invuln = 0;
        this.flash = 0;
        this.walkPhase = 0;
        this.time = 0;

        this.skillCd = 0;
        this.buffDmg = 0;
        this.buffTimer = 0;
        this.dmgReduce = 0;
        this.reduceTimer = 0;
        this.rapidTimer = 0;

        this.dead = false;
        this.revives = stats.revive;
        this.hitStreak = 0;
        this.streakTarget = null;
        this.streakTimer = 0;
    }

    Player.prototype.finalDamage = function (crit, targetIsBoss) {
        var s = this.stats;
        var dmg = s.damage;
        if (crit) dmg *= s.critMul;

        // 濒死协议
        if (s.lowHpRage > 0 && this.hp / this.maxHp < 0.35) dmg *= (1 + s.lowHpRage);
        // 张飞被动
        if (this.char.id === 'zhangfei' && this.hp / this.maxHp < 0.4) dmg *= 1.25;
        // 主动 buff
        dmg *= (1 + this.buffDmg);
        // 连击加成
        if (s.consecutiveHit > 0) dmg *= (1 + Math.min(0.4, this.hitStreak * s.consecutiveHit));
        // Boss 特攻
        if (targetIsBoss) dmg *= (1 + s.bossMul);
        // 赵云被动
        if (this.char.id === 'zhaoyun' && this.rapidTimer > 0) dmg *= 1.0;

        return dmg;
    };

    Player.prototype.currentFireRate = function () {
        var r = this.stats.fireRate;
        if (this.char.id === 'zhaoyun' && this.rapidTimer > 0) r *= 1.25;
        return r;
    };

    Player.prototype.update = function (dt, room) {
        if (this.dead) return;
        this.time += dt;
        var s = this.stats;
        var In = G.Input;

        // —— 计时器 ——
        this.fireCd -= dt;
        this.dashCd -= dt;
        this.skillCd -= dt;
        this.invuln = Math.max(0, this.invuln - dt);
        this.flash = Math.max(0, this.flash - dt * 4);
        this.muzzle = Math.max(0, this.muzzle - dt * 7);
        this.coyote -= dt;
        this.jumpBuf -= dt;
        this.comboT -= dt;
        this.buffTimer -= dt;
        if (this.buffTimer <= 0) this.buffDmg = 0;
        this.reduceTimer -= dt;
        if (this.reduceTimer <= 0) this.dmgReduce = 0;
        this.rapidTimer -= dt;
        this.streakTimer -= dt;
        if (this.streakTimer <= 0) { this.hitStreak = 0; this.streakTarget = null; }

        // —— 回血 ——
        if (s.regen > 0 && this.hp < this.maxHp) {
            this.hp = Math.min(this.maxHp, this.hp + s.regen * dt);
        }

        // —— 瞄准 ——
        var aim = In.aimVec(this.x, this.y - 32, this.facing);
        this.aimAngle = Math.atan2(aim.y, aim.x);
        if (aim.usingMouse) this.facing = Math.cos(this.aimAngle) >= 0 ? 1 : -1;
        this.dir = this.facing;

        // —— 冲刺触发 ——
        var dashKey = In.pressed.ShiftLeft || In.pressed.ShiftRight || In.pressed.KeyL;
        if (dashKey && this.dashCd <= 0 && this.dashLeft > 0 && this.dashT <= 0) {
            this.dashT = 0.17;
            this.dashCd = s.dashCd;
            this.dashLeft--;
            this.dashDir = this.facing;
            this.invuln = Math.max(this.invuln, 0.26);
            G.Audio.play('dash');
            G.FX.ring(this.x, this.y - 26, 6, 34, this.char.color2, 0.3, 3);
            for (var i = 0; i < 8; i++) {
                G.FX.particle({
                    x: this.x + U.jitter(8), y: this.y - U.rand(6, 46),
                    vx: -this.dashDir * U.rand(40, 180), vy: U.jitter(50),
                    life: 0.28, size: 2.4, color: this.char.color2, grav: 0
                });
            }
            if (this.char.id === 'zhaoyun') this.rapidTimer = 1.5;
        }

        // 落地/贴地时恢复冲刺次数
        if (this.onGround) {
            this.dashLeft = s.dashCount;
        }

        // —— 水平移动 ——
        var mv = 0;
        if (In.isDown('KeyA') || In.isDown('ArrowLeft')) mv -= 1;
        if (In.isDown('KeyD') || In.isDown('ArrowRight')) mv += 1;

        if (this.dashT > 0) {
            this.dashT -= dt;
            this.vx = this.dashDir * 820;
            this.vy *= 0.82;
            this.dashTrail.push({ x: this.x, y: this.y, t: 0.22 });
            if (this.dashT <= 0) this.vx *= 0.45;
        } else {
            var target = mv * s.moveSpeed;
            var accel = this.onGround ? ACCEL_GROUND : ACCEL_AIR;
            if (mv !== 0) {
                this.vx = U.approach(this.vx, target, accel * dt);
            } else if (this.onGround) {
                this.vx = U.approach(this.vx, 0, FRICTION * dt);
            } else {
                this.vx *= Math.pow(0.86, dt * 60);
            }
            if (mv !== 0 && !aim.usingMouse) this.facing = mv > 0 ? 1 : -1;
        }

        // —— 跳跃 ——
        var jumpPress = In.pressed.Space || In.pressed.KeyW || In.pressed.ArrowUp || In.pressed.KeyK;
        if (jumpPress) this.jumpBuf = JUMP_BUFFER;

        if (this.jumpBuf > 0) {
            if (this.onGround || this.coyote > 0) {
                this.vy = -s.jump;
                this.onGround = false;
                this.coyote = 0;
                this.jumpBuf = 0;
                this.jumpsLeft = s.doubleJump ? 1 : 0;
                G.Audio.play('jump');
                G.FX.burst(this.x, this.y, this.char.color2, 5, 90, { life: 0.25, size: 1.8, grav: 60 });
            } else if (this.jumpsLeft > 0) {
                this.vy = -s.jump * 0.92;
                this.jumpsLeft--;
                this.jumpBuf = 0;
                G.Audio.play('jump');
                G.FX.ring(this.x, this.y - 10, 4, 22, this.char.color, 0.26, 2);
            }
        }

        // 松手小跳
        var jumpHeld = In.isDown('Space') || In.isDown('KeyW') || In.isDown('ArrowUp') || In.isDown('KeyK');
        if (!jumpHeld && this.vy < -180) this.vy += GRAVITY * 1.5 * dt;

        // —— 重力 ——
        if (this.dashT > 0) {
            this.vy += GRAVITY * 0.25 * dt;
        } else {
            this.vy += GRAVITY * dt;
        }
        this.vy = Math.min(this.vy, MAX_FALL);

        // —— 碰撞 ——
        var wasGround = this.onGround;
        this.onGround = false;
        this.moveAndCollide(dt, room);
        this.wasGround = wasGround;
        if (this.onGround && !wasGround && this.vy >= 0) {
            G.Audio.play('land');
            G.FX.burst(this.x, this.y, '#8ff9ff', 4, 70, { life: 0.2, size: 1.6, grav: 120 });
        }
        if (this.onGround) {
            this.coyote = COYOTE;
            this.jumpsLeft = s.doubleJump ? 1 : 0;
        }

        // 冲刺残影衰减
        for (var d = this.dashTrail.length - 1; d >= 0; d--) {
            this.dashTrail[d].t -= dt;
            if (this.dashTrail[d].t <= 0) this.dashTrail.splice(d, 1);
        }

        // 走路动画相位
        if (this.onGround && Math.abs(this.vx) > 20) {
            this.walkPhase += Math.abs(this.vx) * dt * 0.055;
        } else {
            this.walkPhase = U.damp(this.walkPhase, Math.round(this.walkPhase / Math.PI) * Math.PI, 8, dt);
        }

        // —— 攻击：近战连段 ——
        var wantFire = In.mouse.down || In.isDown('KeyJ');
        if (wantFire && this.fireCd <= 0) {
            this.attack(room);
            this.fireCd = 1 / this.currentFireRate();
        }
        this.updateSwing(dt, room);

        // —— 技能 ——
        var skillKey = In.mouse.pressed && In.isDown('ShiftLeft') ? false : (In.pressed.KeyI || In.pressed.KeyQ);
        if (In.pressed.KeyI || In.pressed.KeyQ) skillKey = true;
        if (skillKey && this.skillCd <= 0) this.useSkill(room);
    };

    Player.prototype.moveAndCollide = function (dt, room) {
        var plats = room.platforms;
        var hw = this.w / 2;

        // X 轴
        this.x += this.vx * dt;
        for (var i = 0; i < plats.length; i++) {
            var p = plats[i];
            if (p.oneWay) continue;
            if (this.x + hw > p.x && this.x - hw < p.x + p.w &&
                this.y > p.y && this.y - this.h < p.y + p.h) {
                if (this.vx > 0) this.x = p.x - hw;
                else if (this.vx < 0) this.x = p.x + p.w + hw;
                this.vx = 0;
            }
        }

        // 房间左右边界
        if (this.x - hw < 14) { this.x = 14 + hw; this.vx = Math.max(0, this.vx); }
        if (this.x + hw > 946) { this.x = 946 - hw; this.vx = Math.min(0, this.vx); }

        // Y 轴
        this.y += this.vy * dt;
        for (var j = 0; j < plats.length; j++) {
            var q = plats[j];
            if (this.x + hw <= q.x || this.x - hw >= q.x + q.w) continue;

            var feet = this.y;
            var head = this.y - this.h;

            if (q.oneWay) {
                // 单向平台：只有下落且上一帧在平台上方才踩住
                if (this.vy >= 0 && feet >= q.y && feet - this.vy * dt <= q.y + 6) {
                    this.y = q.y;
                    this.vy = 0;
                    this.onGround = true;
                }
                continue;
            }

            if (feet > q.y && head < q.y + q.h) {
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

        // 地板兜底
        if (this.y > 470) {
            this.y = 470;
            this.vy = 0;
            this.onGround = true;
        }
    };

    /* ------------------------------------------------------------
     * 近战：一次挥击 = 一个扇形判定窗口
     * 判据是「距离 <= reach + 目标半径」且「与挥击中心的夹角 <= arc/2」。
     * 同一个敌人一次挥击只吃一下，靠 swingTag 标记，避免判定窗口内重复结算。
     * ------------------------------------------------------------ */
    Player.prototype.attack = function (room) {
        var s = this.stats;
        var w = this.char.weapon;
        var combo = s.combo;
        var rate = this.currentFireRate();

        // 连段：窗口内继续按就接着下一段，停手就回到第一段
        if (this.comboT > 0) this.combo = (this.combo + 1) % combo.length;
        else this.combo = 0;
        this.comboT = Math.max(0.42, (1 / rate) * 1.7);

        var finisher = this.combo === combo.length - 1;

        this.swingStep = this.combo;
        this.swingMul = combo[this.combo] || 1;
        this.swingDir = (this.combo % 2 === 0) ? 1 : -1;
        this.swingA = this.aimAngle;
        // 收招更大更远，让最后一下有分量
        this.swingArc = s.reachArc * (finisher ? 1.1 : 0.92);
        this.swingReach = s.reach * (finisher ? 1.1 : 1);
        this.swingDur = s.swingTime * (finisher ? 1.25 : 1);
        this.swingT = this.swingDur;
        this.swingTag = (this.swingTag + 1) | 0;

        // 回响：每第 5 次挥击双倍
        this.shotIndex++;
        this.swingEcho = !!s.echoShot && this.shotIndex % 5 === 0;

        // 连段收招放刀气，这是近战唯一的远程手段，也是"武技"而不是枪
        this.swingWave = finisher;
        this.muzzle = 1;

        // 前冲：不往前贴，近战永远够不着后撤的远程兵
        var lunge = (w.lunge || 36) * (finisher ? 1.25 : 1);
        this.vx += Math.cos(this.aimAngle) * lunge * (this.onGround ? 1 : 0.6);

        G.Audio.play(finisher ? 'shootHeavy' : 'swing');
        if (this.swingWave) this.castWave();
        if (this.swingEcho) G.FX.ring(this.x, this.y - 30, 4, 26, '#ffc94a', 0.3, 2);
    };

    /* 判定窗口内每帧扫一次，敌人走进刀锋也会被削到 */
    Player.prototype.updateSwing = function (dt, room) {
        if (this.swingT <= 0) return;
        this.swingT -= dt;

        var s = this.stats;
        var cx = this.x;
        var cy = this.y - 30;
        var half = this.swingArc * 0.5;
        var reach = this.swingReach;
        var echo = this.swingEcho ? 2 : 1;

        for (var i = 0; i < room.enemies.length; i++) {
            var en = room.enemies[i];
            if (en.dead || en._swingTag === this.swingTag) continue;

            var dx = en.x - cx;
            var dy = en.centerY() - cy;
            var d2 = dx * dx + dy * dy;
            var rr = reach + en.def.radius;
            if (d2 > rr * rr) continue;

            var a = Math.atan2(dy, dx);
            var diff = Math.atan2(Math.sin(a - this.swingA), Math.cos(a - this.swingA));
            // 贴脸时放宽一点角度，否则"就在身前却砍空"非常难受
            var slack = d2 < 1600 ? 0.55 : 0.12;
            if (Math.abs(diff) > half + slack) continue;

            en._swingTag = this.swingTag;
            var crit = Math.random() < s.crit;
            var dmg = this.finalDamage(crit, false) * this.swingMul * echo;
            room.meleeHit(en, dmg, this, crit);
        }

        var boss = room.boss;
        if (boss && !boss.dead && boss.state !== 'intro' && boss._swingTag !== this.swingTag) {
            var bdx = boss.x - cx;
            var bdy = boss.centerY() - cy;
            var bd = Math.sqrt(bdx * bdx + bdy * bdy);
            if (bd <= reach + boss.radius) {
                var ba = Math.atan2(bdy, bdx);
                var bdiff = Math.atan2(Math.sin(ba - this.swingA), Math.cos(ba - this.swingA));
                if (Math.abs(bdiff) <= half + 0.3) {
                    boss._swingTag = this.swingTag;
                    var bcrit = Math.random() < s.crit;
                    var bdmg = this.finalDamage(bcrit, true) * this.swingMul * echo;
                    room.meleeHitBoss(boss, bdmg, this, bcrit);
                }
            }
        }
    };

    /* 刀气：连段收招的远程延伸，形状是月牙而不是子弹 */
    Player.prototype.castWave = function () {
        var s = this.stats;
        var a = this.swingA;
        var dmg = this.finalDamage(false, false) * this.swingMul * 0.55 *
            (this.swingEcho ? 2 : 1);

        G.Bullets.spawn({
            x: this.x + Math.cos(a) * 24,
            y: this.y - 30 + Math.sin(a) * 24,
            vx: Math.cos(a) * s.bulletSpeed,
            vy: Math.sin(a) * s.bulletSpeed,
            damage: dmg,
            // 刀气是月牙，不是盾牌：半径直接决定弧长与粗细，必须收住
            radius: 5 * Math.min(1.5, s.bulletSize),
            color: this.char.color,
            core: '#ffffff',
            friendly: true,
            pierce: 1 + s.pierce,
            bounce: s.bounce,
            homing: s.homing,
            life: 0.42,
            shape: 'wave',
            size: 1.5
        });
        G.FX.ring(this.x + Math.cos(a) * 26, this.y - 30 + Math.sin(a) * 26,
            4, 30, this.char.color2, 0.2, 3);
    };

    Player.prototype.useSkill = function (room) {
        var sk = this.char.skill;
        var s = this.stats;
        this.skillCd = sk.cd;
        G.Audio.play('levelup');

        if (sk.id === 'rende') {
            // 刘备：治疗 + 减伤
            this.heal(this.maxHp * 0.3);
            this.dmgReduce = 0.5;
            this.reduceTimer = 3;
            this.invuln = Math.max(this.invuln, 0.5);
            G.FX.ring(this.x, this.y - 26, 10, 70, '#ffc94a', 0.55, 4);
            G.FX.burst(this.x, this.y - 26, '#ffc94a', 22, 180, { life: 0.7, size: 2.6, grav: -40 });
            G.Audio.play('heal');
        } else if (sk.id === 'wusheng') {
            // 关羽：巨型刀光
            var a = this.aimAngle;
            G.Bullets.spawn({
                x: this.x + Math.cos(a) * 34, y: this.y - 32 + Math.sin(a) * 34,
                vx: Math.cos(a) * 620, vy: Math.sin(a) * 620,
                damage: this.finalDamage(false) * 3.2,
                radius: 17, color: '#5bff9e', core: '#eafff6',
                friendly: true, pierce: 99, life: 0.95,
                shape: 'wave', size: 2
            });
            G.FX.ring(this.x, this.y - 32, 8, 60, '#5bff9e', 0.42, 5);
            G.FX.shake(7);
            G.Audio.play('shootHeavy');
        } else if (sk.id === 'paoxiao') {
            // 张飞：范围震慑
            var R = 215;
            for (var i = room.enemies.length - 1; i >= 0; i--) {
                var e = room.enemies[i];
                if (e.dead) continue;
                if (U.dist(this.x, this.y - 26, e.x, e.y - e.def.h * 0.5) < R) {
                    e.hurt(this.finalDamage(false) * 1.5, this.x, true);
                    e.knockback(260, e.x > this.x ? 1 : -1);
                }
            }
            this.buffDmg = 0.4;
            this.buffTimer = 5;
            G.FX.ring(this.x, this.y - 26, 12, R, '#a86bff', 0.5, 7);
            G.FX.ring(this.x, this.y - 26, 6, R * 0.65, '#ff8a3d', 0.4, 4);
            G.FX.shake(11);
            G.Audio.play('explode', true);
        } else if (sk.id === 'longdan') {
            // 赵云：瞬闪 + 撞击伤害
            var ang = this.aimAngle;
            var dist = 260;
            var sx = this.x, sy = this.y;
            var tx = U.clamp(this.x + Math.cos(ang) * dist, 32, 928);
            var ty = U.clamp(this.y - 26 + Math.sin(ang) * dist * 0.75, 100, 466) + 26;

            for (var k = room.enemies.length - 1; k >= 0; k--) {
                var en = room.enemies[k];
                if (en.dead) continue;
                var d = this.pointSegDist(en.x, en.y - en.def.h * 0.5, sx, sy - 26, tx, ty - 26);
                if (d < 46 + en.def.radius) {
                    en.hurt(this.finalDamage(false) * 2.2, this.x, true);
                    en.knockback(200, en.x > sx ? 1 : -1);
                }
            }

            // 路径残影
            for (var m = 1; m <= 8; m++) {
                var t = m / 8;
                G.FX.particle({
                    x: U.lerp(sx, tx, t), y: U.lerp(sy - 26, ty - 26, t),
                    vx: 0, vy: 0, life: 0.3 + t * 0.15, size: 7 - t * 3,
                    color: '#8ff9ff', grav: 0, drag: 1
                });
            }
            this.x = tx; this.y = ty;
            this.vx = Math.cos(ang) * 200;
            this.invuln = Math.max(this.invuln, 0.4);
            this.rapidTimer = 1.5;
            G.FX.ring(tx, ty - 26, 6, 46, '#8ff9ff', 0.35, 3);
            G.Audio.play('dash');
        }
    };

    Player.prototype.pointSegDist = function (px, py, x1, y1, x2, y2) {
        var dx = x2 - x1, dy = y2 - y1;
        var l2 = dx * dx + dy * dy;
        if (l2 === 0) return U.dist(px, py, x1, y1);
        var t = U.clamp(((px - x1) * dx + (py - y1) * dy) / l2, 0, 1);
        return U.dist(px, py, x1 + t * dx, y1 + t * dy);
    };

    Player.prototype.hurt = function (amount, fromX, ignoreInvuln) {
        if (this.dead) return false;
        if (!ignoreInvuln && this.invuln > 0) return false;

        var s = this.stats;
        var dmg = amount * s.dmgTakenMul;

        // 减伤
        dmg = Math.max(1, dmg - s.armor);
        if (this.dmgReduce > 0) dmg *= (1 - this.dmgReduce);

        // 护盾优先
        if (this.shield > 0) {
            var absorbed = Math.min(this.shield, dmg);
            this.shield -= absorbed;
            dmg -= absorbed;
            G.FX.ring(this.x, this.y - 28, 10, 26, '#8ff9ff', 0.3, 2);
            if (dmg <= 0) {
                this.invuln = Math.max(this.invuln, 0.4);
                G.Audio.play('hit');
                return true;
            }
        }

        this.hp -= dmg;
        this.flash = 1;
        this.invuln = 0.72 + s.invulnAdd;
        this.hitStreak = 0;

        // 击退
        var dir = fromX === undefined ? -this.facing : (this.x >= fromX ? 1 : -1);
        this.vx = dir * 210;
        this.vy = Math.min(this.vy, -150);

        G.FX.text(this.x, this.y - this.h - 6, '-' + Math.round(dmg), '#ff4b5c', 17);
        G.FX.burst(this.x, this.y - 30, '#ff4b5c', 10, 150, { life: 0.4, size: 2.2 });
        G.FX.shake(9);
        G.FX.hit(0.06);
        G.FX.flash('#ff2f8e', 0.22);
        G.Audio.play('hurt');

        if (this.hp <= 0) {
            this.hp = 0;
            if (this.revives > 0) {
                this.revives--;
                this.hp = Math.round(this.maxHp * 0.5);
                this.invuln = 2.2;
                G.FX.ring(this.x, this.y - 28, 10, 90, '#ffc94a', 0.8, 6);
                G.FX.flash('#ffc94a', 0.6);
                G.Audio.play('levelup');
            } else {
                this.die();
            }
        }
        return true;
    };

    Player.prototype.heal = function (amount) {
        if (this.dead) return;
        this.hp = Math.min(this.maxHp, this.hp + amount);
    };

    Player.prototype.addShield = function (amount) {
        this.maxShield = Math.max(this.maxShield, this.stats.shield);
        this.shield = Math.min(this.maxShield, this.shield + amount);
    };

    Player.prototype.refreshStats = function (stats) {
        var oldMax = this.maxHp;
        this.stats = stats;
        this.maxHp = stats.maxHp;
        this.maxShield = stats.shield;
        if (this.maxHp > oldMax) this.hp += (this.maxHp - oldMax);
        this.hp = Math.min(this.hp, this.maxHp);
    };

    Player.prototype.die = function () {
        if (this.dead) return;
        this.dead = true;
        G.Audio.play('death');
        G.FX.burst(this.x, this.y - 26, this.char.color, 46, 300, { life: 1.1, size: 3.4, grav: 200 });
        G.FX.ring(this.x, this.y - 26, 10, 120, this.char.color2, 0.9, 5);
        G.FX.shake(20);
        G.FX.flash('#ffffff', 0.7);
    };

    Player.prototype.draw = function (ctx) {
        if (this.dead) return;

        // 冲刺残影
        for (var i = 0; i < this.dashTrail.length; i++) {
            var t = this.dashTrail[i];
            ctx.globalAlpha = (t.t / 0.22) * 0.28;
            ctx.fillStyle = this.char.color2;
            ctx.beginPath();
            ctx.ellipse(t.x, t.y - 28, 9, 26, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1;
        }

        G.Sprites.drawPlayer(ctx, this);

        // 护盾光圈
        if (this.shield > 0) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = 0.16 + 0.06 * Math.sin(this.time * 4);
            ctx.strokeStyle = '#8ff9ff';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.ellipse(this.x, this.y - 28, 20, 34, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }

        // 减伤光环
        if (this.dmgReduce > 0) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = 0.3;
            ctx.strokeStyle = '#ffc94a';
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.arc(this.x, this.y - 26, 28 + Math.sin(this.time * 7) * 2, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }

        // 伤害加成标记
        if (this.buffDmg > 0) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = 0.5;
            ctx.strokeStyle = '#a86bff';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(this.x, this.y - 52, 6, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }
    };

    G.Player = Player;
    // 供测试计算跳跃峰值：peak = jump² / (2g)
    G.PHYS = { gravity: GRAVITY, maxFall: MAX_FALL };
})();
