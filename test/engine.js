import {chromium,firefox,webkit} from 'playwright-core';

export const engine = process.env.BLOOD_BROWSER || 'chrome';

export async function launch() {
  if (engine === 'chrome') {
    return chromium.launch(process.env.CHROME_PATH ? {executablePath:process.env.CHROME_PATH} : {channel:'chrome'});
  }
  if (engine === 'firefox') return firefox.launch();
  if (engine === 'webkit') return webkit.launch();
  throw new Error('BLOOD_BROWSER must be chrome, firefox or webkit');
}

export async function disconnect(page) {
  // WebKit's offline mode prevents even file: navigation. Block HTTP(S) explicitly.
  if (engine === 'webkit') await page.context().route(/^https?:/,route => route.abort('internetdisconnected'));
  else await page.context().setOffline(true);
}
