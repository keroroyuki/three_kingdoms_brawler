/* ============================================================
 * 特效：粒子 / 伤害数字 / 冲击波 / 屏幕震动 / 命中停顿
 * 所有特效都用叠加混合（lighter）绘制，天然带霓虹感。
 * ============================================================ */
(function () {
    'use strict';
    var G = window.G || (window.G = {});
    var U = G.U;

    var MAX_PARTICLES = 460;

    var FX = {
        parts: [],
        texts: [],
        rings: [],
        beams: [],
        shakeAmt: 0,
        shakeX: 0,
        shakeY: 0,
        hitstop: 0,
        flashAmt: 0,
        flashColor: '#ffffff'
    };

    FX.reset = function () {
        FX.parts.length = 0;
        FX.texts.length = 0;
        FX.rings.length = 0;
        FX.beams.length = 0;
        FX.shakeAmt = 0;
        FX.hitstop = 0;
        FX.flashAmt = 0;
    };

    FX.particle = function (o) {
        if (FX.parts.length >= MAX_PARTICLES) FX.parts.shift();
        FX.parts.push({
            x: o.x, y: o.y,
            vx: o.vx || 0, vy: o.vy || 0,
            life: o.life || 0.5,
            maxLife: o.life || 0.5,
            size: o.size || 2,
            color: o.color || '#ffffff',
            grav: o.grav === undefined ? 320 : o.grav,
            drag: o.drag === undefined ? 0.9 : o.drag,
            streak: o.streak || 0,
            spin: o.spin || 0,
            rot: o.rot || 0,
            square: !!o.square
        });
    };

    FX.burst = function (x, y, color, count, speed, opts) {
        opts = opts || {};
        for (var i = 0; i < count; i++) {
            var a = Math.random() * Math.PI * 2;
            var sp = speed * (0.35 + Math.random() * 0.85);
            FX.particle({
                x: x, y: y,
                vx: Math.cos(a) * sp,
                vy: Math.sin(a) * sp - (opts.up || 0),
                life: (opts.life || 0.45) * (0.6 + Math.random() * 0.8),
                size: (opts.size || 2.4) * (0.6 + Math.random() * 0.9),
                color: color,
                grav: opts.grav === undefined ? 260 : opts.grav,
                streak: opts.streak || 0,
                square: opts.square
            });
        }
    };

    FX.directional = function (x, y, ang, color, count, speed) {
        for (var i = 0; i < count; i++) {
            var a = ang + (Math.random() - 0.5) * 0.9;
            var sp = speed * (0.4 + Math.random());
            FX.particle({
                x: x, y: y,
                vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
                life: 0.2 + Math.random() * 0.3,
                size: 1.4 + Math.random() * 2,
                color: color, grav: 60, streak: 0.7
            });
        }
    };

    FX.text = function (x, y, str, color, size, crit) {
        if (FX.texts.length > 40) FX.texts.shift();
        FX.texts.push({
            x: x + U.jitter(6) * (crit ? 1.6 : 1),
            y: y,
            vy: crit ? -74 : -56,
            str: str,
            color: color,
            size: size || (crit ? 22 : 15),
            life: crit ? 0.9 : 0.68,
            maxLife: crit ? 0.9 : 0.68,
            crit: !!crit
        });
    };

    FX.ring = function (x, y, r0, r1, color, dur, width) {
        FX.rings.push({
            x: x, y: y, r0: r0, r1: r1,
            color: color, life: dur || 0.4, maxLife: dur || 0.4,
            width: width || 3
        });
    };

    FX.beam = function (x1, y1, x2, y2, color, dur, width) {
        FX.beams.push({
            x1: x1, y1: y1, x2: x2, y2: y2,
            color: color, life: dur || 0.16, maxLife: dur || 0.16,
            width: width || 2
        });
    };

    FX.shake = function (amt) {
        FX.shakeAmt = Math.min(26, FX.shakeAmt + amt);
    };

    FX.hit = function (amt) {
        FX.hitstop = Math.max(FX.hitstop, amt || 0.035);
    };

    FX.flash = function (color, amt) {
        FX.flashColor = color || '#ffffff';
        FX.flashAmt = Math.max(FX.flashAmt, amt || 0.5);
    };

    FX.update = function (dt) {
        var i, p;

        for (i = FX.parts.length - 1; i >= 0; i--) {
            p = FX.parts[i];
            p.life -= dt;
            if (p.life <= 0) { FX.parts.splice(i, 1); continue; }
            p.vy += p.grav * dt;
            var d = Math.pow(p.drag, dt * 60);
            p.vx *= d; p.vy *= d;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.rot += p.spin * dt;
        }

        for (i = FX.texts.length - 1; i >= 0; i--) {
            p = FX.texts[i];
            p.life -= dt;
            if (p.life <= 0) { FX.texts.splice(i, 1); continue; }
            p.y += p.vy * dt;
            p.vy *= Math.pow(0.9, dt * 60);
        }

        for (i = FX.rings.length - 1; i >= 0; i--) {
            p = FX.rings[i];
            p.life -= dt;
            if (p.life <= 0) FX.rings.splice(i, 1);
        }

        for (i = FX.beams.length - 1; i >= 0; i--) {
            p = FX.beams[i];
            p.life -= dt;
            if (p.life <= 0) FX.beams.splice(i, 1);
        }

        FX.shakeAmt = Math.max(0, FX.shakeAmt - dt * 60);
        var s = FX.shakeAmt;
        FX.shakeX = (Math.random() * 2 - 1) * s;
        FX.shakeY = (Math.random() * 2 - 1) * s;

        FX.hitstop = Math.max(0, FX.hitstop - dt);
        FX.flashAmt = Math.max(0, FX.flashAmt - dt * 2.4);
    };

    FX.draw = function (ctx, camX, camY) {
        camX = camX || 0; camY = camY || 0;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        var i, p, a;

        // 冲击波
        for (i = 0; i < FX.rings.length; i++) {
            p = FX.rings[i];
            a = p.life / p.maxLife;
            var r = U.lerp(p.r1, p.r0, a * a);
            ctx.globalAlpha = a * 0.85;
            ctx.strokeStyle = p.color;
            ctx.lineWidth = p.width * a + 0.6;
            ctx.beginPath();
            ctx.arc(p.x + camX, p.y + camY, r, 0, Math.PI * 2);
            ctx.stroke();
        }

        // 光束
        for (i = 0; i < FX.beams.length; i++) {
            p = FX.beams[i];
            a = p.life / p.maxLife;
            ctx.globalAlpha = a;
            ctx.strokeStyle = p.color;
            ctx.lineWidth = p.width * a + 0.5;
            ctx.beginPath();
            ctx.moveTo(p.x1 + camX, p.y1 + camY);
            ctx.lineTo(p.x2 + camX, p.y2 + camY);
            ctx.stroke();
        }

        // 粒子
        for (i = 0; i < FX.parts.length; i++) {
            p = FX.parts[i];
            a = U.clamp(p.life / p.maxLife, 0, 1);
            ctx.globalAlpha = a;
            ctx.fillStyle = p.color;
            if (p.streak > 0) {
                var len = p.streak * 12;
                ctx.strokeStyle = p.color;
                ctx.lineWidth = p.size * a;
                ctx.beginPath();
                ctx.moveTo(p.x + camX, p.y + camY);
                ctx.lineTo(p.x + camX - p.vx * 0.02 * len, p.y + camY - p.vy * 0.02 * len);
                ctx.stroke();
            } else if (p.square) {
                ctx.fillRect(p.x + camX - p.size / 2, p.y + camY - p.size / 2, p.size, p.size);
            } else {
                ctx.beginPath();
                ctx.arc(p.x + camX, p.y + camY, p.size * (0.4 + a * 0.6), 0, Math.PI * 2);
                ctx.fill();
            }
        }

        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';

        // 伤害数字
        for (i = 0; i < FX.texts.length; i++) {
            p = FX.texts[i];
            a = U.clamp(p.life / p.maxLife, 0, 1);
            var sz = p.size * (p.crit ? (1 + (1 - a) * 0.25) : 1);
            ctx.globalAlpha = a > 0.4 ? 1 : a / 0.4;
            ctx.font = '800 ' + sz.toFixed(0) + 'px Consolas, "Microsoft YaHei", sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.lineWidth = 3;
            ctx.strokeStyle = 'rgba(4,2,10,0.85)';
            ctx.strokeText(p.str, p.x + camX, p.y + camY);
            ctx.fillStyle = p.color;
            ctx.fillText(p.str, p.x + camX, p.y + camY);
        }

        ctx.globalAlpha = 1;
        ctx.restore();
    };

    G.FX = FX;
})();
