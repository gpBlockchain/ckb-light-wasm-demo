import {createECDH} from "crypto";
import type {Browser, Page} from "playwright";

// Construct once per RPC bridge, not once per worker or browser context.
export function createDemoPageOpener(url: string): (browser: Browser) => Promise<Page> {
    const identity = createECDH("secp256k1");
    identity.generateKeys();
    const key = "0x" + identity.getPrivateKey("hex").padStart(64, "0");
    const origin = new URL(url).origin;

    return async (browser: Browser) => {
        // browser.newPage() owns a fresh context; closing the page disposes it.
        const page = await browser.newPage();
        await page.addInitScript(({origin, key}) => {
            if (window === window.top && location.origin === origin) {
                (window as Window & {__ckbDemoNetworkSecretKey?: string}).__ckbDemoNetworkSecretKey = key;
            }
        }, {origin, key});
        await page.goto(url);
        return page;
    };
}
