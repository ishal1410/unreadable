const checks = {
  async 'C# gives the eight numbers'() {
    // Not imported at the top of the file: without C# this check has to fail, and the page has to say so.
    const { ready } = await import('./rules.js');
    same(await ready(), {
      wait: 0.9,
      half: 128,
      speed: 440,
      length: 45,
      tests: 5,
      unread: 2000,
      unreadable: 2600,
      pause: 1.2,
    });
  },

  async 'Every file of the offline list is there and is the right one'() {
    const list = await offlineList();
    if (!list) return noList;
    if (list.version !== game.build) return `this page is still build ${game.build}, and ${list.version} is online`;
    const wrong = [];
    await Promise.all(list.assets.map(async ({ url, hash }) => {
      try {
        // The service worker doesn't know an address with ?check, so this file comes from the network. Its store may
        // hold an older build. The browser itself refuses a file with another fingerprint.
        await fetch(`${url}?check`, { integrity: hash, cache: 'no-cache' });
      } catch {
        wrong.push(url);
      }
    }));
    if (wrong.length) throw new Error(`Missing or different: ${wrong.join(', ')}`);
  },

  async 'After this visit the page needs no network'() {
    if (!await offlineList()) return noList;
    const { installing } = await navigator.serviceWorker.register('service-worker.js', { updateViaCache: 'none' });
    if (installing) await stored(installing);
    const missing = [];
    for (const { name } of [{ name: 'index.html' }, ...performance.getEntriesByType('resource')]) {
      // Nobody needs these offline: the service worker, its list, and the copies that the check above has asked for.
      if (/service-worker(-assets)?\.js$|\?check$/.test(name)) continue;
      if (!await caches.match(name, { cacheName: `offline-cache-${game.build}` })) missing.push(name);
    }
    if (missing.length) throw new Error(`Not stored: ${missing.join(', ')}`);
  },

  // The last one, so that it sees what the others have asked for.
  async 'The page asks only for its own files'() {
    if (!await offlineList()) return noList;
    const own = new URL('./', location).href;
    const strange = performance.getEntriesByType('resource').filter(({ name }) => !name.startsWith(own));
    if (strange.length) throw new Error(strange.map(({ name }) => name).join(', '));
  },
};

const noList = 'not published, or no network';

/** All files of the page, as the build has written them down. The service worker never stores the list itself. */
async function offlineList() {
  try {
    const script = await (await fetch('service-worker-assets.js', { cache: 'no-store' })).text();
    const { version, assets } = JSON.parse(script.slice(script.indexOf('{'), script.lastIndexOf('}') + 1));
    // The development server has a list too, but it is wrong after every edit. Only a published page names a commit.
    return /^[0-9a-f]{7}$/.test(version) ? { version, assets } : null;
  } catch {
    return null;
  }
}

/** Waits until the service worker has stored every file. With one wrong file it gives up and stores nothing. */
function stored(worker) {
  return new Promise((done, fail) => {
    worker.addEventListener('statechange', () => {
      if (worker.state === 'redundant') fail(new Error('The service worker gave up'));
      else done();
    });
  });
}

/** A check that can't look gives back the reason. The sum goes into the title, where a script outside can read it. */
export async function runChecks() {
  const list = document.createElement('ol');
  document.body.replaceChildren(list, document.querySelector('#offline'));
  const failed = [];
  let skipped = 0;
  for (const [name, check] of Object.entries(checks)) {
    const line = document.createElement('li');
    try {
      const reason = await check();
      if (reason) skipped++;
      line.textContent = reason ? `not checked: ${reason}. ${name}` : `OK: ${name}`;
    } catch (error) {
      failed.push(name);
      line.textContent = `FAILED: ${name}. ${error.message}`;
    }
    list.append(line);
  }
  const all = Object.keys(checks).length;
  document.title = failed.length
    ? `FAILED ${failed.length} of ${all}: ${failed.join(', ')}`
    : `OK ${all - skipped} of ${all}${skipped ? `, ${skipped} not checked` : ''}`;
}

function same(got, wanted) {
  const gotText = JSON.stringify(got);
  const wantedText = JSON.stringify(wanted);
  if (gotText !== wantedText) throw new Error(`${gotText} instead of ${wantedText}`);
}
