// Requires Python Playwright and Chrome (override with CHROME_BIN). The fixture uses the real Drawer
// inside a transformed panel, as the product and order tabs do.
const { mkdtempSync, writeFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const esbuild = require('esbuild');

const dir = mkdtempSync(path.join(tmpdir(), 'dropship-drawer-'));
try {
  esbuild.buildSync({
    stdin: {
      contents: `import React from 'react';
import { createRoot } from 'react-dom/client';
import { Drawer } from './app/components/ui/Drawer';
function Fixture() {
  const [open, setOpen] = React.useState(true);
  return <>
  <button id="open" onClick={() => setOpen(true)}>Open</button>
  <div style={{transform:'translateY(0)',position:'relative',width:'300px',height:'200px',margin:'80px'}}>
    <Drawer open={open} onClose={() => setOpen(false)} title="Fixture">Fixture body</Drawer>
  </div>
  </>;
}
createRoot(document.getElementById('root')).render(<Fixture />);
setTimeout(() => {
  const backdrop = document.querySelector('[aria-label="Close panel"]');
  const r = backdrop.getBoundingClientRect();
  document.body.dataset.viewport = innerWidth + 'x' + innerHeight;
  const covers = r.left === 0 && r.top === 0 && r.width === innerWidth && r.height === innerHeight;
  backdrop.click();
  setTimeout(() => {
    const closed = !document.querySelector('[aria-label="Close panel"]');
    document.getElementById('open').click();
    setTimeout(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', {key:'Escape'}));
      setTimeout(() => {
        const escaped = !document.querySelector('[aria-label="Close panel"]');
        document.body.dataset.result = covers && closed && escaped ? 'pass' : 'fail';
      }, 50);
    }, 50);
  }, 50);
}, 300);`,
      resolveDir: process.cwd(), loader: 'tsx',
    },
    bundle: true, outfile: path.join(dir, 'fixture.js'), platform: 'browser', jsx: 'automatic',
  });
  writeFileSync(path.join(dir, 'fixture.html'), `<!doctype html><style>
body{margin:0}.fixed{position:fixed}.absolute{position:absolute}.inset-0{inset:0}
</style><div id="root"></div><script src="fixture.js"></script>`);
  const output = execFileSync('python3', [path.join(process.cwd(), 'scripts/check-drawer-browser.py'),
    `file://${path.join(dir, 'fixture.html')}`], { encoding: 'utf8', timeout: 30000 });
  process.stdout.write(output);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
