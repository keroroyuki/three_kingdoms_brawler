/* playwright-core 解析：不同机器/不同版本安装位置不同，按候选列表依次尝试 */
'use strict';
const fs = require('fs');
const path = require('path');

const npmRoot = 'C:/Users/14512/AppData/Roaming/npm/node_modules';
const wbRoot = 'C:/Users/14512/.workbuddy/binaries/node/versions';

const candidates = [
    process.env.PW_PATH,
    npmRoot + '/openclaw/node_modules/playwright-core',
    npmRoot + '/openclaw_disabled/node_modules/playwright-core',
    npmRoot + '/playwright-core',
    npmRoot + '/playwright/node_modules/playwright-core',
    'playwright-core'
];

/* 兜底：扫描 .workbuddy 下各 node 版本与 npm 全局包 */
try {
    fs.readdirSync(wbRoot).forEach(v => {
        candidates.push(path.join(wbRoot, v, 'node_modules/playwright-core'));
    });
} catch (e) { /* 目录不存在则跳过 */ }

try {
    fs.readdirSync(npmRoot).forEach(pkg => {
        candidates.push(path.join(npmRoot, pkg, 'node_modules/playwright-core'));
    });
} catch (e) { /* 目录不存在则跳过 */ }

let pw = null;
let used = '';
for (const c of candidates.filter(Boolean)) {
    try { pw = require(c); used = c; break; } catch (e) { /* 继续尝试 */ }
}

if (!pw) throw new Error('找不到 playwright-core，请用 PW_PATH 指定');
if (process.env.PW_VERBOSE) console.log('playwright-core: ' + used);

module.exports = pw;
