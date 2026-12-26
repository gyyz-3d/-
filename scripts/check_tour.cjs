// Exercise the actual compiled navigation data, including point 0 and the nearby
// library / centenary markers. Run from verify.py without browser dependencies.
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { inflateSync } = require('node:zlib');
const { runInNewContext } = require('node:vm');
const load = name => readFileSync(resolve(__dirname, '../src/game', name));
const catalog = JSON.parse(load('tour-v1.json')).landmarks;
const w = new WebAssembly.Instance(new WebAssembly.Module(load('assets/engine/engine.wasm')), {
  wasi_snapshot_preview1: {fd_write: () => 0, fd_seek: () => 0, fd_close: () => 0},
  browser: {sound() {}}
}).exports;
w._initialize();
const data = inflateSync(load('assets/data/nav.zlib'));
const ptr = w.reserve(data.length);
new Uint8Array(w.memory.buffer, ptr, data.length).set(data);
w.start(42);
const points = Array.from({ length: 34 }, (_, id) => {
  const start = w.mark(id, 0);
  const buffer = Buffer.from(w.memory.buffer);
  return { id, name: buffer.toString('utf8', start, buffer.indexOf(0, start)),
    x: w.markXY(id, 0), y: w.markXY(id, 1) };
});
const location = new URL('file:///game.html');
const { CampusTour, tourRequest, tourPath, nearbyTour, matchMarkers } = runInNewContext(
  load('js/tour.js') + '\n({CampusTour,tourRequest,tourPath,nearbyTour,matchMarkers})',
  { w, points, location, URLSearchParams, txt() {} }
);
const stops = matchMarkers(catalog, points);
assert.equal(stops.length, catalog.length);
assert.equal(stops.length, 4);
assert.equal(matchMarkers(catalog, points.map(p => ({ ...p, name: '?' }))).length, 0);
function snapshot() {
  w.advance(.016, 0, 0, 0, 0, 0);
  w.snapshot(1.5, .016);
  return new Float32Array(w.memory.buffer, w.framePtr(0), 160);
}
for (const lang of ['zh', 'en']) {
  location.search = '?lang=' + lang;
  for (const stop of stops) {
    location.hash = '#landmark=' + stop.id;
    const tour = new CampusTour(catalog);
    if (snapshot()[74]) w.action(2, 0);
    tour.start();
    const d = snapshot();
    assert.equal(d[74], 1);
    assert.ok(Math.hypot(d[128] - stop.marker.x, d[129] - stop.marker.y) < .1);
    assert.equal(nearbyTour(stops, points, d, tour.selected), stop);
    const prefix = lang === 'en' ? '/en/tour/' : '/tour/';
    assert.equal(tourPath(tour.request.lang, tour.request.origin), prefix + location.hash);
    w.action(20, 18);
    assert.equal(nearbyTour(stops, points, snapshot(), tour.selected), undefined);
    assert.equal(tour.request.origin.id, stop.id);
  }
}
const ambiguous = snapshot().slice();
ambiguous[128] = -186.5;
ambiguous[129] = 32;
assert.equal(nearbyTour(stops, points, ambiguous), undefined);
for (const address of ['#landmark=0', '#zone=study', '#landmark=library&next=bad',
    '?lang=fr#landmark=lake', '?lang=en&lang=zh#landmark=lake']) {
  const request = tourRequest(new URL(address, 'https://example.org/game/'), catalog);
  assert.ok(request.invalid && !request.origin);
}
assert.equal(tourPath('en'), '/en/tour/');
const position = snapshot().slice();
const library = stops.find(s => s.id === 'library');
position[128] = library.marker.x;
position[129] = library.marker.y;
assert.equal(nearbyTour(stops, points, position), library);
position[90] = 1;
assert.equal(nearbyTour(stops, points, position, 7), undefined);
position[90] = 0;
position[75] = 0;
assert.equal(nearbyTour(stops, points, position, 7), undefined);
assert.equal(tourRequest(new URL('https://example.org/game/'), catalog).origin, undefined);
console.log('Verified four tour arrivals, ambiguous areas and return paths in both languages');
