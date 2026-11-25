/* ============================================================
 * 楼层地图生成：5x3 网格上随机游走，保证连通
 * 起点在左中，最远房间为首领，其余分配商店/宝箱/精英/战斗
 * ============================================================ */
(function () {
    'use strict';
    var G = window.G || (window.G = {});

    var GW = 5, GH = 3;

    function key(x, y) { return x + ',' + y; }

    function generate(rng, floorIdx, roomCount) {
        var grid = {};
        var list = [];

        function add(x, y) {
            var n = {
                gx: x, gy: y,
                type: 'combat',
                doors: { left: false, right: false, up: false, down: false },
                visited: false,
                cleared: false
            };
            grid[key(x, y)] = n;
            list.push(n);
            return n;
        }

        var start = add(0, 1);
        start.type = 'start';
        start.visited = true;
        start.cleared = true;

        var guard = 0;
        while (list.length < roomCount && guard < 4000) {
            guard++;
            var from = rng.pick(list);
            var dirs = rng.shuffle([[1, 0], [-1, 0], [0, 1], [0, -1]]);
            for (var d = 0; d < dirs.length; d++) {
                var nx = from.gx + dirs[d][0];
                var ny = from.gy + dirs[d][1];
                if (nx < 0 || nx >= GW || ny < 0 || ny >= GH) continue;
                if (grid[key(nx, ny)]) continue;
                add(nx, ny);
                break;
            }
        }

        // 门与邻接
        list.forEach(function (n) {
            var l = grid[key(n.gx - 1, n.gy)];
            var r = grid[key(n.gx + 1, n.gy)];
            var u = grid[key(n.gx, n.gy - 1)];
            var dn = grid[key(n.gx, n.gy + 1)];
            n.doors.left = !!l;
            n.doors.right = !!r;
            n.doors.up = !!u;
            n.doors.down = !!dn;
            n.neighbors = {
                left: l || null, right: r || null, up: u || null, down: dn || null
            };
        });

        // BFS 距离
        var dist = {};
        dist[key(start.gx, start.gy)] = 0;
        var queue = [start];
        while (queue.length) {
            var cur = queue.shift();
            var dd = dist[key(cur.gx, cur.gy)];
            ['left', 'right', 'up', 'down'].forEach(function (dir) {
                var nb = cur.neighbors[dir];
                if (nb && dist[key(nb.gx, nb.gy)] === undefined) {
                    dist[key(nb.gx, nb.gy)] = dd + 1;
                    queue.push(nb);
                }
            });
        }

        // 最远的作为首领房
        var bossNode = start, maxD = 0;
        list.forEach(function (n) {
            var d = dist[key(n.gx, n.gy)] || 0;
            if (d > maxD) { maxD = d; bossNode = n; }
            n.dist = d;
        });
        bossNode.type = 'boss';

        // 其余房间分配
        var rest = list.filter(function (n) {
            return n !== start && n !== bossNode;
        });
        rng.shuffle(rest);

        var eliteCount = floorIdx >= 4 ? 2 : (floorIdx >= 2 ? 1 : 0);
        var idx = 0;

        if (rest.length > idx) rest[idx++].type = 'shop';
        if (rest.length > idx) rest[idx++].type = 'treasure';
        for (var e = 0; e < eliteCount && idx < rest.length; e++) {
            rest[idx++].type = 'elite';
        }

        return {
            grid: grid,
            list: list,
            start: start,
            boss: bossNode,
            width: GW,
            height: GH,
            floorIdx: floorIdx,
            roomCount: list.length
        };
    }

    G.MapGen = { generate: generate, GW: GW, GH: GH };
})();
