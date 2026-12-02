// Run against the built demo. localNodeInfo is local: no testnet peers are required.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {createDemoPageOpener} = require('../src/demo-page');

async function peerId(page, initializer) {
    const id = await page.evaluate(async name => {
        await window[name]();
        try {
            return (await window.client.localNodeInfo()).nodeId;
        } finally {
            await window.client.stop();
        }
    }, initializer);
    assert.ok(typeof id === 'string' && id.length > 0, 'localNodeInfo must return a PeerId');
    return id;
}

async function main() {
    const url = process.argv[2] || 'http://localhost:8000';
    const browser = await chromium.launch({executablePath: process.env.CHROMIUM_EXECUTABLE_PATH});
    try {
        const bridgeA = createDemoPageOpener(url);
        const bridgeB = createDemoPageOpener(url);
        const first = await bridgeA(browser);
        const id = await peerId(first, 'initWorkersDev');
        assert.equal(await peerId(first, 'initWorkersDev'), id, 'stop/start must preserve identity');
        await first.close();

        const reset = await bridgeA(browser);
        assert.equal(await peerId(reset, 'initWorkers'), id, 'a clean context must retain the bridge identity');
        await reset.close();

        const independent = await bridgeB(browser);
        const other = await peerId(independent, 'initWorkers');
        assert.notEqual(other, id, 'independent bridges must not share an identity');
        console.log(`PASS: restart and clean context retained ${id}; independent bridge used ${other}.`);
    } finally {
        await browser.close();
    }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
