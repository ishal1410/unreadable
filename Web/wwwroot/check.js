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
};

/** The sum goes into the title, because a script outside the page can read that. */
export async function runChecks() {
  const list = document.createElement('ol');
  document.body.replaceChildren(list);
  const failed = [];
  for (const [name, check] of Object.entries(checks)) {
    const line = document.createElement('li');
    try {
      await check();
      line.textContent = `OK: ${name}`;
    } catch (error) {
      failed.push(name);
      line.textContent = `FAILED: ${name}. ${error.message}`;
    }
    list.append(line);
  }
  const all = Object.keys(checks).length;
  document.title = failed.length
    ? `FAILED ${failed.length} of ${all}: ${failed.join(', ')}`
    : `OK ${all} of ${all}`;
}

function same(got, wanted) {
  const gotText = JSON.stringify(got);
  const wantedText = JSON.stringify(wanted);
  if (gotText !== wantedText) throw new Error(`${gotText} instead of ${wantedText}`);
}
