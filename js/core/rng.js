/* ============================================================
 * 种子随机数（mulberry32）
 * 肉鸽游戏需要可复现的随机：同一颗种子生成的楼层/道具完全一致。
 * ============================================================ */
(function () {
    'use strict';
    var G = window.G || (window.G = {});

    function RNG(seed) {
        this.seed = (seed >>> 0) || 1;
        this.s = this.seed;
    }

    RNG.prototype.next = function () {
        this.s = (this.s + 0x6D2B79F5) >>> 0;
        var t = this.s;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    RNG.prototype.range = function (a, b) { return a + this.next() * (b - a); };

    RNG.prototype.int = function (a, b) { return Math.floor(a + this.next() * (b - a + 1)); };

    RNG.prototype.pick = function (arr) { return arr[Math.floor(this.next() * arr.length)]; };

    RNG.prototype.chance = function (p) { return this.next() < p; };

    RNG.prototype.shuffle = function (arr) {
        for (var i = arr.length - 1; i > 0; i--) {
            var j = Math.floor(this.next() * (i + 1));
            var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
        }
        return arr;
    };

    /* 按权重抽取：list 里每项需有 weight，>0 */
    RNG.prototype.weighted = function (list) {
        var total = 0, i;
        for (i = 0; i < list.length; i++) total += (list[i].weight || 0);
        if (total <= 0) return list[0];
        var r = this.next() * total;
        for (i = 0; i < list.length; i++) {
            r -= (list[i].weight || 0);
            if (r <= 0) return list[i];
        }
        return list[list.length - 1];
    };

    /* 六位随机种子，便于分享 */
    RNG.newSeed = function () {
        return Math.floor(Math.random() * 900000) + 100000;
    };

    G.RNG = RNG;
})();
