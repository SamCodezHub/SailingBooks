/* Build the static client portion of the Vercel project. Deploy from the repo
 * root so Vercel includes both web/dist and the root api/ serverless functions.
 * The desktop app and `npm run server` serve the shared renderer directly.
 *
 *   node web/build.js        ->  web/dist/
 *
 * Upload web/dist as a static site. On first load you type the laptop's public
 * address (from `npm run tunnel`) into the "Laptop address" box; it is
 * remembered on the device.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(__dirname, 'dist');
function read(p) { return fs.readFileSync(p, 'utf8'); }

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

// index.html: inline the sign-in gate, load the shim before the renderer
let html = read(path.join(ROOT, 'renderer', 'index.html'));
const gate = read(path.join(__dirname, 'login.html'));
html = html.replace('<div id="app">', gate + '\n<div id="app">');
// themes.js is already in the page; only the browser-only parts are added here.
html = html.replace(/<script src="renderer\.js"><\/script>/,
    '<script src="api-shim.js"></script>\n<script src="login.js"></script>\n<script src="renderer.js"></script>');
  // The app runs from renderer/, so it reaches the icon in ../assets/. This copy
  // sits at the root of the site, where that would point outside it and leave a
  // broken image where the brand mark should be.
  html = html.replace(/\.\.\/assets\//g, 'assets/');
  fs.writeFileSync(path.join(OUT, 'index.html'), html);

fs.writeFileSync(path.join(OUT, 'styles.css'), read(path.join(ROOT, 'renderer', 'styles.css')));
fs.copyFileSync(path.join(ROOT,'server','mp4-chapters.js'),path.join(OUT,'mp4-chapters.js'));
fs.copyFileSync(path.join(__dirname,'chapter-worker.js'),path.join(OUT,'chapter-worker.js'));
fs.copyFileSync(path.join(ROOT,'renderer','reading.js'),path.join(OUT,'reading.js'));
fs.copyFileSync(path.join(ROOT,'renderer','icons.js'),path.join(OUT,'icons.js'));
fs.writeFileSync(path.join(OUT, 'renderer.js'), read(path.join(ROOT, 'renderer', 'renderer.js')));
fs.writeFileSync(path.join(OUT, 'themes.js'), read(path.join(ROOT, 'renderer', 'themes.js')));
fs.writeFileSync(path.join(OUT, 'api-shim.js'), read(path.join(__dirname, 'api-shim.js')));
fs.writeFileSync(path.join(OUT, 'login.js'), read(path.join(__dirname, 'login.js')));
fs.writeFileSync(path.join(OUT, 'cloud-client.js'), read(path.join(ROOT, 'renderer', 'cloud-client.js')));
fs.mkdirSync(path.join(OUT, 'assets'), { recursive: true });
fs.copyFileSync(path.join(ROOT, 'assets', 'icon-header.png'), path.join(OUT, 'assets', 'icon-header.png'));
fs.writeFileSync(path.join(OUT, 'vercel.json'), JSON.stringify({ cleanUrls: true }, null, 2));

// index.html and the PDF worker reach for ../node_modules/... — on a static
// host that resolves to /node_modules/..., so the libraries have to travel with
// the bundle or EPUBs and PDFs silently break. Vercel installs the runtime
// dependencies first (see vercel.json), so the files are there to copy.
const VENDOR = [
  ['node_modules/jszip/dist/jszip.min.js', 'node_modules/jszip/dist/jszip.min.js'],
  ['node_modules/pdfjs-dist/build/pdf.js', 'node_modules/pdfjs-dist/build/pdf.js'],
  ['node_modules/pdfjs-dist/build/pdf.worker.js', 'node_modules/pdfjs-dist/build/pdf.worker.js']
];
let missing = 0;
for (const [from, to] of VENDOR) {
  const src = path.join(ROOT, from);
  const dest = path.join(OUT, to);
  if (!fs.existsSync(src)) {
    console.error('  MISSING ' + from + ' — run `npm install` first, or EPUBs and PDFs will not work here.');
    missing++;
    continue;
  }
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
  console.log('  + ' + to + '  ' + (fs.statSync(dest).size / 1024).toFixed(0) + ' kB');
}
if (missing) process.exitCode = 1;

console.log('Static client written to ' + OUT);

/* ------------------------------------------------------------------
   The website itself: web/site/
   The copy above is what the phone app bundles and what `npm run server`
   hands out, so it must stay exactly as it is. The public site is a
   download page for the desktop and Android apps.
   ------------------------------------------------------------------ */
const SITE = path.join(__dirname, 'site');
const pkg = JSON.parse(read(path.join(ROOT, 'package.json')));
const version = pkg.version;

fs.rmSync(SITE, { recursive: true, force: true });
fs.mkdirSync(SITE, { recursive: true });
fs.copyFileSync(path.join(__dirname, 'signup.html'), path.join(SITE, 'signup.html'));
fs.writeFileSync(path.join(SITE, 'vercel.json'), JSON.stringify({ cleanUrls: true }, null, 2));
fs.mkdirSync(path.join(SITE, 'assets'), { recursive: true });
fs.copyFileSync(path.join(ROOT, 'assets', 'icon-header.png'), path.join(SITE, 'assets', 'icon-header.png'));
// Only the public site needs the 3D scene, its fonts and its fallback stills.
const world = path.join(SITE, 'world');
fs.cpSync(path.join(__dirname, 'world'), world, { recursive:true });
function publishAsset(source, name = path.basename(source)) {
  fs.copyFileSync(path.join(ROOT, 'node_modules', source), path.join(world, name));
}
for (const file of ['three.module.min.js','three.core.min.js']) publishAsset('three/build/' + file);
publishAsset('three/examples/jsm/objects/Reflector.js');
publishAsset('three/LICENSE', 'three-LICENSE.txt');
for (const [family, styles] of Object.entries({
  'cormorant-garamond':['600-normal','500-italic'], manrope:['500-normal','600-normal']
})) {
  const dir = '@fontsource/' + family;
  publishAsset(dir + '/LICENSE', family + '-LICENSE.txt');
  for (const style of styles) publishAsset(dir + '/files/' + family + '-latin-' + style + '.woff2');
}

// Downloads. The phone app is small enough to serve from here. The Windows
// installer is over Vercel's 100 MB limit, so its address is set in
// web/downloads.json and has to point somewhere the file actually lives.
// The app is kept in downloads/ in the repository, because Vercel builds on its
// own machines where release/ is not uploaded - an APK that only exists in the
// build folder makes a download link that 404s the moment anyone visits.
const downloads = fs.existsSync(path.join(__dirname, 'downloads.json'))
  ? JSON.parse(read(path.join(__dirname, 'downloads.json'))) : {};
const mb = f => (f && fs.existsSync(f) ? (fs.statSync(f).size / 1024 / 1024).toFixed(1) + ' MB' : null);
const apkVersion = downloads.apk?.match(/Sailing-Books-([0-9.]+)[.]apk$/)?.[1] || version;
const apkName = `Sailing-Books-${apkVersion}.apk`;
const apkCandidates = [
  path.join(__dirname, '..', 'downloads', apkName),
  path.join(ROOT, 'release', version, apkName)
];
const apkSrc = apkCandidates.find(f => fs.existsSync(f)) || null;

let apkUrl = downloads.apk || '';
let apkSize = mb(apkSrc);
if (apkSrc) {
  fs.mkdirSync(path.join(SITE, 'downloads'), { recursive: true });
  fs.copyFileSync(apkSrc, path.join(SITE, 'downloads', path.basename(apkSrc)));
  console.log('  + downloads/' + path.basename(apkSrc) + '  ' + apkSize);
  if (!apkUrl) apkUrl = `/downloads/${path.basename(apkSrc)}`;
}
const exeUrl = downloads.exe || '';
let landing = read(path.join(__dirname, 'landing.html'));
const escapeAttribute = value => String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const put = (token, value) => { landing = landing.split(token).join(value); };
// The Windows installer can go live after the source version changes.
const windowsVersion = exeUrl.match(/Sailing-Books-Setup-(\d+\.\d+\.\d+)\.exe(?:[?#]|$)/i)?.[1] || version;
put('__WINDOWS_VERSION__', escapeAttribute(windowsVersion));
put('__VERSION__', escapeAttribute(apkVersion));
put('__EXE_URL__', escapeAttribute(exeUrl || '#downloads'));
put('__APK_URL__', escapeAttribute(apkUrl || '#downloads'));
put('__APK_SIZE__', escapeAttribute(apkSize || 'Free'));
if (!exeUrl) {
  landing = landing.replace(/<a class="btn" href="#downloads"><svg><use href="#win".*?<\/a>/g,
    '<span class="btn">Windows coming soon</span>');
}
if (!apkUrl) landing = landing.replace(/<!-- apk -->[\s\S]*?<!-- \/apk -->/g, '');
fs.writeFileSync(path.join(SITE, 'index.html'), landing);

console.log('\nWebsite written to ' + SITE);
console.log('  front page: the product, with ' + (apkUrl ? 'the phone app to download' : 'no phone app yet') +
  (exeUrl ? ' and the installer' : ' and no installer address yet'));
if (!exeUrl) console.log('  set "exe" in web/downloads.json to where the Windows installer is published.');

console.log('\nDeploy the repository root with `npm run deploy` so the /api/cloud functions are included.');
