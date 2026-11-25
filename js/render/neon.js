/* ============================================================
 * 霓虹绘制工具
 * 用「三层描边」模拟辉光，比 shadowBlur 快一个数量级：
 *   外层宽而极淡 → 中层半透明 → 内层实色亮芯
 * 所有绘制都作用在当前 ctx 上，调用方负责 save/restore 之外的状态。
 * ============================================================ */
(function () {
    'use strict';
    var G = window.G || (window.G = {});

    var PAL = {
        cyan: '#35f2e6',
        ice: '#8ff9ff',
        magenta: '#ff2f8e',
        pink: '#ff8ac4',
        violet: '#a86bff',
        blue: '#3d7bff',
        gold: '#ffc94a',
        amber: '#ff8a3d',
        green: '#5bff9e',
        lime: '#c6ff4a',
        red: '#ff4b5c',
        white: '#eafcff',
        steel: '#7c93b8',
        bg0: '#06030f',
        bg1: '#0d0720',
        bg2: '#150b2e',
        ink: '#03020a'
    };

    /* 通用：给定路径函数，画三层辉光描边 */
    function glowStroke(ctx, pathFn, color, lw, alpha) {
        alpha = alpha === undefined ? 1 : alpha;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.strokeStyle = color;

        ctx.globalAlpha = alpha * 0.10;
        ctx.lineWidth = lw * 5.5;
        ctx.beginPath(); pathFn(ctx); ctx.stroke();

        ctx.globalAlpha = alpha * 0.28;
        ctx.lineWidth = lw * 2.3;
        ctx.beginPath(); pathFn(ctx); ctx.stroke();

        ctx.globalAlpha = alpha;
        ctx.lineWidth = lw;
        ctx.beginPath(); pathFn(ctx); ctx.stroke();

        ctx.globalAlpha = 1;
    }

    function glowFill(ctx, pathFn, color, alpha) {
        ctx.fillStyle = color;
        ctx.globalAlpha = (alpha === undefined ? 1 : alpha);
        ctx.beginPath(); pathFn(ctx); ctx.fill();
        ctx.globalAlpha = 1;
    }

    var neon = {
        PAL: PAL,
        glowStroke: glowStroke,
        glowFill: glowFill,

        rect: function (ctx, x, y, w, h, color, lw, alpha) {
            glowStroke(ctx, function (c) { c.rect(x, y, w, h); }, color, lw || 2, alpha);
        },

        fillRect: function (ctx, x, y, w, h, color, alpha) {
            ctx.globalAlpha = alpha === undefined ? 1 : alpha;
            ctx.fillStyle = color;
            ctx.fillRect(x, y, w, h);
            ctx.globalAlpha = 1;
        },

        line: function (ctx, x1, y1, x2, y2, color, lw, alpha) {
            glowStroke(ctx, function (c) { c.moveTo(x1, y1); c.lineTo(x2, y2); }, color, lw || 2, alpha);
        },

        circle: function (ctx, x, y, r, color, lw, alpha) {
            glowStroke(ctx, function (c) { c.arc(x, y, r, 0, Math.PI * 2); }, color, lw || 2, alpha);
        },

        dot: function (ctx, x, y, r, color, alpha) {
            ctx.globalAlpha = 0.18 * (alpha === undefined ? 1 : alpha);
            ctx.fillStyle = color;
            ctx.beginPath(); ctx.arc(x, y, r * 3.2, 0, Math.PI * 2); ctx.fill();
            ctx.globalAlpha = alpha === undefined ? 1 : alpha;
            ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
            ctx.globalAlpha = 1;
        },

        /* 切角矩形：赛博 UI 的基础形状 */
        chamferRect: function (ctx, x, y, w, h, cut, color, lw, alpha, fill) {
            var path = function (c) {
                c.moveTo(x + cut, y);
                c.lineTo(x + w - cut, y);
                c.lineTo(x + w, y + cut);
                c.lineTo(x + w, y + h - cut);
                c.lineTo(x + w - cut, y + h);
                c.lineTo(x + cut, y + h);
                c.lineTo(x, y + h - cut);
                c.lineTo(x, y + cut);
                c.closePath();
            };
            if (fill) {
                ctx.globalAlpha = typeof fill === 'number' ? fill : 1;
                ctx.fillStyle = color;
                ctx.beginPath(); path(ctx); ctx.fill();
                ctx.globalAlpha = 1;
            }
            if (lw > 0) glowStroke(ctx, path, color, lw, alpha);
        },

        /* 斜切装饰块 */
        slash: function (ctx, x, y, w, h, skew, color, alpha) {
            glowFill(ctx, function (c) {
                c.moveTo(x + skew, y);
                c.lineTo(x + w + skew, y);
                c.lineTo(x + w, y + h);
                c.lineTo(x, y + h);
                c.closePath();
            }, color, alpha);
        },

        /* 文字（可选辉光）。返回测量宽度 */
        text: function (ctx, str, x, y, o) {
            o = o || {};
            var size = o.size || 16;
            var weight = o.weight || 700;
            var font = (o.italic ? 'italic ' : '') + weight + ' ' + size + 'px ' +
                (o.font || '"Noto Sans SC","Microsoft YaHei",sans-serif');
            ctx.font = font;
            ctx.textAlign = o.align || 'left';
            ctx.textBaseline = o.baseline || 'alphabetic';
            if (o.letterSpacing && ctx.letterSpacing !== undefined) {
                ctx.letterSpacing = o.letterSpacing + 'px';
            }

            if (o.mono) {
                // 等宽数字，用于 HUD 读数
                ctx.font = weight + ' ' + size + 'px Consolas, "Courier New", monospace';
            }

            if (o.glow) {
                ctx.save();
                ctx.shadowColor = o.glowColor || o.color || PAL.white;
                ctx.shadowBlur = o.glow;
                ctx.globalAlpha = 1;
                ctx.fillStyle = o.color || PAL.white;
                ctx.fillText(str, x, y);
                ctx.shadowBlur = o.glow * 0.5;
                ctx.fillText(str, x, y);
                ctx.restore();
            } else {
                ctx.globalAlpha = o.alpha === undefined ? 1 : o.alpha;
                ctx.fillStyle = o.color || PAL.white;
                ctx.fillText(str, x, y);
                ctx.globalAlpha = 1;
            }

            var w = ctx.measureText(str).width;
            if (o.letterSpacing && ctx.letterSpacing !== undefined) ctx.letterSpacing = '0px';
            return w;
        },

        /* 发光进度条 */
        bar: function (ctx, x, y, w, h, ratio, color, bgColor) {
            ratio = G.U.clamp(ratio, 0, 1);
            ctx.globalAlpha = 0.5;
            ctx.fillStyle = bgColor || '#120a24';
            ctx.fillRect(x, y, w, h);
            ctx.globalAlpha = 1;

            if (ratio > 0) {
                ctx.globalAlpha = 0.22;
                ctx.fillStyle = color;
                ctx.fillRect(x - 1, y - 2, w * ratio + 2, h + 4);
                ctx.globalAlpha = 1;
                ctx.fillStyle = color;
                ctx.fillRect(x, y, w * ratio, h);
                // 顶部高光
                ctx.globalAlpha = 0.7;
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(x, y, w * ratio, Math.max(1, h * 0.3));
                ctx.globalAlpha = 1;
            }
        },

        /* 网格地面线 */
        gridLine: function (ctx, x1, y1, x2, y2, color, alpha, lw) {
            ctx.globalAlpha = alpha;
            ctx.strokeStyle = color;
            ctx.lineWidth = lw || 1;
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.stroke();
            ctx.globalAlpha = 1;
        },

        /* 菱形/棱形装饰 */
        diamond: function (ctx, x, y, r, color, lw, alpha) {
            glowStroke(ctx, function (c) {
                c.moveTo(x, y - r);
                c.lineTo(x + r, y);
                c.lineTo(x, y + r);
                c.lineTo(x - r, y);
                c.closePath();
            }, color, lw || 1.5, alpha);
        }
    };

    G.Neon = neon;
})();
