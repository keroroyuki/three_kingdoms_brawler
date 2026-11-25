/* ============================================================
 * 子弹系统：玩家弹与敌方弹共用一套结构
 * 移动 / 追踪 / 生命周期在这里；碰撞判定交给 room.js 统一处理
 * ============================================================ */
(function () {
    'use strict';
    var G = window.G || (window.G = {});
    var U = G.U;

    var Bullets = {
        list: []
    };

    Bullets.clear = function () { Bullets.list.length = 0; };

    Bullets.spawn = function (o) {
        var b = {
            x: o.x, y: o.y,
            vx: o.vx, vy: o.vy,
            angle: Math.atan2(o.vy, o.vx),
            speed: Math.sqrt(o.vx * o.vx + o.vy * o.vy),
            damage: o.damage || 1,
            radius: o.radius || 4,
            color: o.color || '#35f2e6',
            core: o.core || '#ffffff',
            friendly: !!o.friendly,
            pierce: o.pierce || 0,
            bounce: o.bounce || 0,
            homing: o.homing || 0,
            life: o.life || 1.6,
            maxLife: o.life || 1.6,
            size: o.size || 1,
            shape: o.shape || 'bolt',
            crit: !!o.crit,
            heavy: !!o.heavy,
            hitSet: null,
            dead: false,
            wobble: o.wobble || 0,
            t: 0,
            waveAmp: o.waveAmp || 0,
            trail: o.trail === undefined ? true : o.trail
        };
        Bullets.list.push(b);
        return b;
    };

    /* 圆形弹幕：以某点为中心放射 */
    Bullets.radial = function (x, y, count, speed, o) {
        var offset = (o && o.offset) || 0;
        for (var i = 0; i < count; i++) {
            var a = offset + i / count * Math.PI * 2;
            Bullets.spawn({
                x: x, y: y,
                vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
                damage: o.damage, radius: o.radius || 5,
                color: o.color, core: o.core,
                friendly: o.friendly, life: o.life || 2.4,
                shape: o.shape || 'orb', size: o.size || 1
            });
        }
    };

    /* 扇形弹幕 */
    Bullets.fan = function (x, y, angle, count, spread, speed, o) {
        for (var i = 0; i < count; i++) {
            var a = angle - spread / 2 + (count === 1 ? spread / 2 : i / (count - 1) * spread);
            Bullets.spawn({
                x: x, y: y,
                vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
                damage: o.damage, radius: o.radius || 5,
                color: o.color, core: o.core,
                friendly: o.friendly, life: o.life || 2.2,
                shape: o.shape || 'orb', size: o.size || 1
            });
        }
    };

    Bullets.update = function (dt, enemies, player) {
        var list = Bullets.list;
        for (var i = list.length - 1; i >= 0; i--) {
            var b = list[i];
            b.t += dt;
            b.life -= dt;

            if (b.dead || b.life <= 0) {
                list.splice(i, 1);
                continue;
            }

            // 追踪
            if (b.homing > 0) {
                var target = null, best = 1e9;
                if (b.friendly && enemies) {
                    for (var e = 0; e < enemies.length; e++) {
                        var en = enemies[e];
                        if (en.dead) continue;
                        var d = U.dist2(b.x, b.y, en.x, en.y - en.def.h * 0.5);
                        if (d < best) { best = d; target = en; }
                    }
                }
                if (target) {
                    var wantA = Math.atan2(target.y - target.def.h * 0.45 - b.y, target.x - b.x);
                    var curA = Math.atan2(b.vy, b.vx);
                    var na = U.angleLerp(curA, wantA, Math.min(1, b.homing * dt * 7));
                    b.vx = Math.cos(na) * b.speed;
                    b.vy = Math.sin(na) * b.speed;
                    b.angle = na;
                }
            }

            b.x += b.vx * dt;
            b.y += b.vy * dt;

            // 出界
            if (b.x < -60 || b.x > 1020 || b.y < -60 || b.y > 600) {
                if (b.bounce > 0) {
                    // 在房间边界内反弹
                    if (b.x < 8) { b.x = 8; b.vx = Math.abs(b.vx); }
                    if (b.x > 952) { b.x = 952; b.vx = -Math.abs(b.vx); }
                    if (b.y < 40) { b.y = 40; b.vy = Math.abs(b.vy); }
                    if (b.y > 466) { b.y = 466; b.vy = -Math.abs(b.vy); }
                    b.bounce--;
                } else {
                    list.splice(i, 1);
                    continue;
                }
            }
        }
    };

    Bullets.draw = function (ctx) {
        var list = Bullets.list;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';

        for (var i = 0; i < list.length; i++) {
            var b = list[i];
            var a = 1;
            if (b.life < 0.16) a = b.life / 0.16;
            ctx.globalAlpha = a;

            if (b.shape === 'bolt' || b.shape === 'laser') {
                // 拖尾
                var tl = b.shape === 'laser' ? 26 : 14;
                var tx = b.x - b.vx / (b.speed || 1) * tl;
                var ty = b.y - b.vy / (b.speed || 1) * tl;

                ctx.strokeStyle = b.color;
                ctx.lineWidth = b.radius * 2.4;
                ctx.globalAlpha = a * 0.22;
                ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(b.x, b.y); ctx.stroke();

                ctx.globalAlpha = a * 0.85;
                ctx.lineWidth = b.radius * 1.1;
                ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(b.x, b.y); ctx.stroke();

                ctx.strokeStyle = b.core;
                ctx.lineWidth = Math.max(1, b.radius * 0.5);
                ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(b.x, b.y); ctx.stroke();

                ctx.fillStyle = b.core;
                ctx.beginPath(); ctx.arc(b.x, b.y, Math.max(1.2, b.radius * 0.62), 0, Math.PI * 2); ctx.fill();
            } else if (b.shape === 'orb') {
                var r = b.radius * (1 + Math.sin(b.t * 18) * 0.08);
                ctx.globalAlpha = a * 0.2;
                ctx.fillStyle = b.color;
                ctx.beginPath(); ctx.arc(b.x, b.y, r * 2.4, 0, Math.PI * 2); ctx.fill();

                ctx.globalAlpha = a * 0.9;
                ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, Math.PI * 2); ctx.fill();

                ctx.fillStyle = b.core;
                ctx.globalAlpha = a;
                ctx.beginPath(); ctx.arc(b.x, b.y, r * 0.46, 0, Math.PI * 2); ctx.fill();
            } else if (b.shape === 'wave') {
                // 刀光：一段弧形
                ctx.globalAlpha = a * 0.8;
                ctx.strokeStyle = b.color;
                ctx.lineWidth = b.radius * 2;
                ctx.beginPath();
                ctx.arc(b.x, b.y, b.radius * 4, b.angle - 1.1, b.angle + 1.1);
                ctx.stroke();
                ctx.strokeStyle = b.core;
                ctx.lineWidth = b.radius * 0.7;
                ctx.beginPath();
                ctx.arc(b.x, b.y, b.radius * 4, b.angle - 1.1, b.angle + 1.1);
                ctx.stroke();
            } else if (b.shape === 'shard') {
                // 菱形碎片
                ctx.globalAlpha = a;
                ctx.fillStyle = b.color;
                ctx.save();
                ctx.translate(b.x, b.y);
                ctx.rotate(b.angle);
                ctx.beginPath();
                ctx.moveTo(7, 0); ctx.lineTo(0, 3.4); ctx.lineTo(-6, 0); ctx.lineTo(0, -3.4);
                ctx.closePath();
                ctx.fill();
                ctx.fillStyle = b.core;
                ctx.beginPath();
                ctx.moveTo(4, 0); ctx.lineTo(0, 1.4); ctx.lineTo(-3, 0); ctx.lineTo(0, -1.4);
                ctx.closePath();
                ctx.fill();
                ctx.restore();
            }
        }

        ctx.globalAlpha = 1;
        ctx.restore();
    };

    G.Bullets = Bullets;
})();
