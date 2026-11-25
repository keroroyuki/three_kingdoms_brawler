/*
 * 打包成可直接发给别人的 zip。
 *   node _test/pack.js
 * 产物：dist/赛博三国肉鸽 v0.1.zip
 *
 * 为什么自己写 zip 而不用 Compress-Archive：
 * 中文文件名需要置 ZIP 的 UTF-8 标志位（通用标志 bit 11），
 * 否则对方解压可能看到乱码文件名。自己拼字节最可控。
 */
'use strict';

var fs = require('fs');
var path = require('path');
var zlib = require('zlib');

var ROOT = path.resolve(__dirname, '..');
var DIST = path.join(ROOT, 'dist');
var VER = 'v0.1';
var TOP = '赛博三国肉鸽 ' + VER;          // zip 内顶层文件夹
var OUT = path.join(DIST, TOP + '.zip');

/* 只有这些进包。_test / _shots / docs / AGENTS.md 之类一律不发。 */
var INCLUDE_DIRS = ['css', 'js'];
var INCLUDE_FILES = ['index.html'];

/* ---------- CRC32 ---------- */
var CRC_TABLE = (function () {
    var t = new Int32Array(256);
    for (var n = 0; n < 256; n++) {
        var c = n;
        for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
        t[n] = c;
    }
    return t;
})();

function crc32(buf) {
    var c = -1;
    for (var i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ -1) >>> 0;
}

/* ---------- DOS 时间 ---------- */
function dosTime(d) {
    return ((d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)) & 0xFFFF;
}
function dosDate(d) {
    return (((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()) & 0xFFFF;
}

/* ---------- 收集文件 ---------- */
function walk(dir) {
    var out = [];
    fs.readdirSync(dir).forEach(function (name) {
        var full = path.join(dir, name);
        if (fs.statSync(full).isDirectory()) out = out.concat(walk(full));
        else out.push(full);
    });
    return out;
}

var files = [];
INCLUDE_FILES.forEach(function (f) {
    var full = path.join(ROOT, f);
    if (fs.existsSync(full)) files.push(full);
});
INCLUDE_DIRS.forEach(function (d) {
    var full = path.join(ROOT, d);
    if (fs.existsSync(full)) files = files.concat(walk(full));
});

/* ---------- 生成 zip ---------- */
var chunks = [];      // 文件数据区
var central = [];     // 中央目录
var offset = 0;
var now = new Date();
var tTime = dosTime(now), tDate = dosDate(now);

function addEntry(absPath, zipName, data) {
    var nameBuf = Buffer.from(zipName, 'utf8');
    var raw = data || fs.readFileSync(absPath);
    var deflated = zlib.deflateRawSync(raw, { level: 9 });
    /* 压不动就存原文，避免小文件反而变大 */
    var useDeflate = deflated.length < raw.length;
    var body = useDeflate ? deflated : raw;
    var method = useDeflate ? 8 : 0;
    var sum = crc32(raw);
    var FLAG = 0x0800;              // bit 11：文件名为 UTF-8

    var lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0);
    lh.writeUInt16LE(20, 4);        // version needed
    lh.writeUInt16LE(FLAG, 6);
    lh.writeUInt16LE(method, 8);
    lh.writeUInt16LE(tTime, 10);
    lh.writeUInt16LE(tDate, 12);
    lh.writeUInt32LE(sum, 14);
    lh.writeUInt32LE(body.length, 18);
    lh.writeUInt32LE(raw.length, 22);
    lh.writeUInt16LE(nameBuf.length, 26);
    lh.writeUInt16LE(0, 28);        // extra len

    chunks.push(lh, nameBuf, body);

    var cd = Buffer.alloc(46);
    cd.writeUInt32LE(0x02014b50, 0);
    cd.writeUInt16LE(0x031E, 4);    // made by: unix, 3.0
    cd.writeUInt16LE(20, 6);
    cd.writeUInt16LE(FLAG, 8);
    cd.writeUInt16LE(method, 10);
    cd.writeUInt16LE(tTime, 12);
    cd.writeUInt16LE(tDate, 14);
    cd.writeUInt32LE(sum, 16);
    cd.writeUInt32LE(body.length, 20);
    cd.writeUInt32LE(raw.length, 24);
    cd.writeUInt16LE(nameBuf.length, 28);
    cd.writeUInt16LE(0, 30);        // extra
    cd.writeUInt16LE(0, 32);        // comment
    cd.writeUInt16LE(0, 34);        // disk start
    cd.writeUInt16LE(0, 36);        // internal attrs
    cd.writeUInt32LE((0o100644 << 16) >>> 0, 38);   // -rw-r--r--（<< 是有符号运算，必须转无符号）
    cd.writeUInt32LE(offset, 42);

    central.push(cd, nameBuf);
    offset += lh.length + nameBuf.length + body.length;
}

/* 说明文件放第一个，解压后一眼能看到 */
var README = [
    '霓虹三国 · 义体深渊   ' + VER,
    '========================================',
    '',
    '【怎么开始】',
    '  双击本文件夹里的 index.html，浏览器会自动打开游戏。',
    '  不需要安装任何东西，不需要联网。',
    '',
    '【推荐浏览器】',
    '  Chrome 或 Edge（Windows）、Safari（Mac）都可以。',
    '  如果打开是空白页，把浏览器更新到最新版再试。',
    '',
    '【操作】',
    '  W A S D    移动',
    '  鼠标        瞄准',
    '  鼠标左键    射击',
    '  空格        跳跃',
    '  Shift       冲刺（有冷却，冲刺时无敌）',
    '  Q           释放武将技能',
    '  E           交互（开传送门等）',
    '  Esc         暂停',
    '  M           静音',
    '',
    '【怎么玩】',
    '  1. 选一个蜀国武将（刘备 / 关羽 / 张飞 / 赵云），每人武器和技能不同。',
    '  2. 一个房间一个房间清怪，清完右边门会亮，走过去进入下一个房间。',
    '  3. 打完一层的小地图所有房间，从地图中央的传送门进入下一层。',
    '  4. 每过一层可以三选一拿一个祝福，永久变强。',
    '  5. 撑过 10 层就算通关。死了没关系，重开一局重新来，道具每局都不一样。',
    '',
    '【小提示】',
    '  - 冲刺不只是位移，它有无敌帧，看到弹幕糊过来就往斜上冲。',
    '  - 纪念品会一直堆在左上角的格子里，凑齐同类效果强很多。',
    '  - 第 10 层的首领会变身两次，血条分段变色就是提醒。',
    '  - 怕死就多点生命上限和护盾的祝福，别硬堆伤害。',
    '',
    '【注意】',
    '  - 这个游戏必须用键盘和鼠标，手机上玩不了。',
    '  - 通关次数、最高层数这些记录存在浏览器里，换个浏览器就没了。',
    '',
    '  主角原型：三国演义。美术与设定为赛博朋克二次创作。',
    ''
].join('\r\n');

addEntry(null, TOP + '/玩前必读.txt', Buffer.concat([
    Buffer.from([0xEF, 0xBB, 0xBF]),          // BOM，保证记事本不乱码
    Buffer.from(README, 'utf8')
]));

files.sort();
files.forEach(function (full) {
    var rel = path.relative(ROOT, full).split(path.sep).join('/');
    addEntry(full, TOP + '/' + rel);
});

var cdBuf = Buffer.concat(central);
var eocd = Buffer.alloc(22);
eocd.writeUInt32LE(0x06054b50, 0);
eocd.writeUInt16LE(0, 4);
eocd.writeUInt16LE(0, 6);
eocd.writeUInt16LE(files.length + 1, 8);
eocd.writeUInt16LE(files.length + 1, 10);
eocd.writeUInt32LE(cdBuf.length, 12);
eocd.writeUInt32LE(offset, 16);
eocd.writeUInt16LE(0, 20);

if (!fs.existsSync(DIST)) fs.mkdirSync(DIST);

var zip = Buffer.concat(chunks.concat([cdBuf, eocd]));
fs.writeFileSync(OUT, zip);

var srcBytes = files.reduce(function (s, f) { return s + fs.statSync(f).size; }, 0);
console.log('打包完成');
console.log('  文件      : ' + path.relative(ROOT, OUT));
console.log('  条目      : ' + (files.length + 1) + ' 个（含说明文件）');
console.log('  原始大小  : ' + (srcBytes / 1024).toFixed(0) + ' KB');
console.log('  压缩后    : ' + (zip.length / 1024).toFixed(0) + ' KB');
