/* ============================================================
 * 霓虹三国 · 义体深渊  —  通用工具
 * 纯函数集合，无副作用，方便任何地方调用。
 * ============================================================ */
(function () {
    'use strict';
    var G = window.G || (window.G = {});

    var rgbCache = {};

    function hexToRgb(hex) {
        if (rgbCache[hex]) return rgbCache[hex];
        var h = hex.replace('#', '');
        if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
        var n = parseInt(h, 16);
        var out = { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
        rgbCache[hex] = out;
        return out;
    }

    var U = {
        PI2: Math.PI * 2,

        clamp: function (v, a, b) { return v < a ? a : (v > b ? b : v); },

        lerp: function (a, b, t) { return a + (b - a) * t; },

        /* 与帧率无关的平滑趋近 */
        damp: function (a, b, lambda, dt) {
            return U.lerp(a, b, 1 - Math.exp(-lambda * dt));
        },

        approach: function (a, b, step) {
            if (a < b) return Math.min(a + step, b);
            return Math.max(a - step, b);
        },

        sign: function (v) { return v < 0 ? -1 : (v > 0 ? 1 : 0); },

        rand: function (a, b) {
            if (b === undefined) { b = a; a = 0; }
            return a + Math.random() * (b - a);
        },

        randInt: function (a, b) { return Math.floor(a + Math.random() * (b - a + 1)); },

        pick: function (arr) { return arr[Math.floor(Math.random() * arr.length)]; },

        shuffle: function (arr) {
            for (var i = arr.length - 1; i > 0; i--) {
                var j = Math.floor(Math.random() * (i + 1));
                var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
            }
            return arr;
        },

        chance: function (p) { return Math.random() < p; },

        dist: function (ax, ay, bx, by) {
            var dx = bx - ax, dy = by - ay;
            return Math.sqrt(dx * dx + dy * dy);
        },

        dist2: function (ax, ay, bx, by) {
            var dx = bx - ax, dy = by - ay;
            return dx * dx + dy * dy;
        },

        /* 角度插值（处理 -PI..PI 环绕） */
        angleLerp: function (a, b, t) {
            var d = ((b - a + Math.PI) % U.PI2 + U.PI2) % U.PI2 - Math.PI;
            return a + d * t;
        },

        aabb: function (ax, ay, aw, ah, bx, by, bw, bh) {
            return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
        },

        easeOutCubic: function (t) { var p = 1 - t; return 1 - p * p * p; },
        easeInCubic: function (t) { return t * t * t; },
        easeOutBack: function (t) {
            var c1 = 1.70158, c3 = c1 + 1;
            var p = t - 1;
            return 1 + c3 * p * p * p + c1 * p * p;
        },

        /* 带透明度的颜色字符串 */
        rgba: function (hex, a) {
            var c = hexToRgb(hex);
            return 'rgba(' + c.r + ',' + c.g + ',' + c.b + ',' + a + ')';
        },

        /* amount > 0 提亮，< 0 压暗，范围 -1..1 */
        shade: function (hex, amount) {
            var c = hexToRgb(hex);
            var f = function (v) {
                var r = amount > 0 ? v + (255 - v) * amount : v * (1 + amount);
                return U.clamp(Math.round(r), 0, 255);
            };
            return 'rgb(' + f(c.r) + ',' + f(c.g) + ',' + f(c.b) + ')';
        },

        /* 数字千分位 */
        num: function (n) {
            n = Math.floor(n);
            return n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
        },

        /* 在画布上写竖排文字 */
        verticalText: function (ctx, text, x, y, gap) {
            for (var i = 0; i < text.length; i++) {
                ctx.fillText(text[i], x, y + i * gap);
            }
        },

        /* 把 #rrggbb 转成 THREE 无关的 [r,g,b] 0..255 */
        rgbArr: function (hex) {
            var c = hexToRgb(hex);
            return [c.r, c.g, c.b];
        },

        /* 随机抖动量，用于受击震动 */
        jitter: function (amount) { return (Math.random() * 2 - 1) * amount; }
    };

    G.U = U;
    G.hexToRgb = hexToRgb;
})();
