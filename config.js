/* Target services — when a service changes its domain or endpoint, edit only this file.
 * latencyUrl : lightweight endpoint used for first load / response time / stability / failed checks
 *              (a stable static asset such as favicon.ico)
 * download   : static asset used for the download test; bytes is its real size (check with `curl -sI`).
 *              Files smaller than 50 KB are scored by time, not speed.
 * Adding a service: append one entry to targets — the page picks it up automatically. */
window.SPEEDTEST_CONFIG = {
  // latency: how many checks per service; gapMs: pause after each request, the way a chat goes back and forth
  rounds: { latency: 30, download: 3, timeoutMs: 6000, gapMs: 1000 },
  targets: [
    {
      id: 'opencode',
      name: 'OpenCode',
      desc: 'opencode.ai',
      site: 'https://opencode.ai/',
      latencyUrl: 'https://opencode.ai/favicon.ico',
      download: { url: 'https://opencode.ai/favicon.ico', bytes: 15086 }
    },
    {
      id: 'commandcode',
      name: 'CommandCode',
      desc: 'commandcode.ai',
      site: 'https://commandcode.ai/',
      latencyUrl: 'https://commandcode.ai/favicon.ico',
      download: { url: 'https://commandcode.ai/favicon.ico', bytes: 15086 }
    },
    {
      id: 'opendesign',
      name: 'OpenDesign',
      desc: 'open-design.ai',
      site: 'https://open-design.ai/',
      latencyUrl: 'https://open-design.ai/favicon.ico',
      download: { url: 'https://open-design.ai/favicon.ico', bytes: 2877 }
    },
    {
      id: 'openkodo',
      name: 'OpenKodo',
      desc: 'openkodo.ai',
      site: 'https://openkodo.ai/',
      latencyUrl: 'https://openkodo.ai/favicon.ico',
      download: { url: 'https://openkodo.ai/favicon.ico', bytes: 33626 }
    },
    {
      id: 'clinepass',
      name: 'ClinePass',
      desc: 'cline.bot',
      site: 'https://cline.bot/',
      // cline.bot has no /favicon.ico (404); this is the icon its own pages point to
      latencyUrl: 'https://cline.bot/assets/branding/favicons/favicon-256x256.png',
      download: { url: 'https://cline.bot/assets/branding/favicons/favicon-256x256.png', bytes: 4329 }
    }
  ]
};
