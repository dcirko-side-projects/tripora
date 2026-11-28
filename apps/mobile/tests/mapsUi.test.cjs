const { test } = require('node:test');
const assert = require('node:assert/strict');
const { featureHarness, places, entries, trip } = require('./featureUiHarness.cjs');
const { randomUUID } = require('node:crypto');
const { mkdtempSync, rmSync } = require('node:fs');
const { join } = require('node:path');
const { tmpdir } = require('node:os');
const point = { latitude: 45.81, longitude: 15.98, displayName: 'Synthetic cafe, QA island', provider: 'osm', providerId: 'N123' };
const config = { tileUrl: 'https://tile.example.test/{z}/{x}/{y}.png', attribution: 'Synthetic attribution', attributionUrl: 'https://example.test/copyright' };

test('linked accommodation persists on two days, supports fullscreen day filtering and exports the chosen day', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'tripora-plan-'));
  const options = { databaseFile: join(folder, 'account.sqlite'), requests: async () => config };
  let h;
  try {
    h = await featureHarness('places', options);
    await h.press('Dodaj mjesto');
    await h.fill('Naziv mjesta', 'Synthetic hotel');
    const editor = h.root.findByType('Modal');
    await h.run(() => editor.findAllByType('Pressable').find(node => node.props.accessibilityLabel === 'Smještaj').props.onPress());
    await h.press('Spremi mjesto');
    const [hotel] = places.placeSnapshot(h.db).places;
    assert.equal(hotel.category, 'accommodation');
    places.savePlace(h.db, trip.id, { ...hotel, location: { ...point, displayName: 'Synthetic hotel' } }, randomUUID, hotel.id);
    await h.close(); h = undefined;

    h = await featureHarness('work', options);
    for (const date of ['Dan 1. 11. 2026.', 'Dan 2. 11. 2026.']) {
      await h.press(date);
      await h.press('Dodaj spremljeno mjesto');
      await h.press('Synthetic hotel');
      const row = h.button('Otvori aktivnost Synthetic hotel');
      assert.ok(row.findAll(node => node.type?.name === 'Icon').some(icon => icon.props.name === 'bed'));
    }
    assert.deepEqual(entries.entrySnapshot(h.db).entries.map(e => e.data.placeId), [hotel.id, hotel.id]);
    await h.close(); h = undefined;
    h = await featureHarness('work', options);
    await h.press('Karta plana');
    assert.equal(h.root.findAllByType('MapMarker').length, 1);
    await h.press('Otvori kartu preko cijelog zaslona');
    await h.press('3. 11. 2026.');
    assert.equal(h.root.findAllByType('MapMarker').length, 0);
    await h.press('2. 11. 2026.');
    await h.press('Smještaj');
    await h.run(() => h.root.findByType('MapMarker').props.onPress());
    assert.match(h.text(), /Otvori navigaciju/);
    await h.press('Označi posjećenim');
    assert.equal(places.placeSnapshot(h.db).places.find(p => p.id === hotel.id).visited, true);
    assert.equal(entries.entrySnapshot(h.db).entries.every(entry => !entry.data.done), true);
    await h.press('Zatvori obrazac');
    await h.press('Zatvori kartu');

    await h.press('Izvezi mjesta za odabrani dan');
    h.control.shareFailure = true;
    await h.press('Izvezi popis (JSON)');
    assert.match(h.text(), /Datoteku nije moguće izvesti/);
    h.control.shareFailure = false;
    await h.press('Izvezi popis (JSON)');
    await h.press('Izvezi oznake karte (GeoJSON)');
    const [json, geo] = h.control.exported;
    assert.match(json.uri, /tripora-mjesta-2026-11-02\.json$/);
    assert.equal(json.options.mimeType, 'application/json');
    assert.deepEqual(json.data.places[0].plan.map(visit => visit.date), ['2026-11-02']);
    assert.deepEqual(geo.data.features[0].geometry.coordinates, [point.longitude, point.latitude]);
    await h.press('Zatvori obrazac');
    await h.press('Raspored');
    for (const date of ['Dan 2. 11. 2026.', 'Dan 1. 11. 2026.']) {
      await h.press(date);
      const row = h.button('Otvori aktivnost Synthetic hotel');
      assert.ok(row.findAllByType('Text').some(node => node.children.join('') === 'Smještaj · Posjećeno'));
    }
    await h.press('Otvori aktivnost Synthetic hotel');
    await h.press('Vrati na popis za posjetiti');
    assert.equal(places.placeSnapshot(h.db).places.find(p => p.id === hotel.id).visited, false);
    await h.press('Ukloni iz rasporeda');
    await h.confirm();
    assert.deepEqual(entries.entrySnapshot(h.db).entries.filter(e => !e.deleted).map(e => e.data.date), ['2026-11-02']);
    assert.equal(places.placeSnapshot(h.db).places.find(p => p.id === hotel.id).deleted, false);
  } finally {
    await h?.close();
    rmSync(folder, { recursive: true, force: true });
  }
});

test('unknown or missing place category uses the neutral location icon', () => {
  const { loader } = require('./uiHarness.cjs');
  const { markerAppearance } = loader({ 'react-native': { StyleSheet: { create: value => value } }, 'react-native-svg': {} })(join(__dirname, '../src/features/places/mapPresentation.ts'));
  for (const category of [undefined, '', 'unknown', 'restaurant']) assert.equal(markerAppearance(category).icon, 'pin');
});

for (const platform of ['android', 'ios']) test(`${platform} fullscreen map is isolated from scrolling, closes with back/button and opens marker details`, async () => {
  const h = await featureHarness('places', { platform, requests: async path => path.endsWith('/search') ? { items: [point] } : config });
  try {
    await h.press('Dodaj mjesto'); await h.fill('Naziv mjesta', 'Synthetic cafe');
    await h.press('Pronađi mjesto'); await h.press(point.displayName); await h.press('Spremi mjesto');
    await h.press('Karta'); await h.press('Otvori kartu preko cijelog zaslona');
    const fullscreen = h.root.findAllByType('Modal').find(n => n.props.presentationStyle === 'fullScreen');
    assert.ok(fullscreen);
    assert.equal(fullscreen.findAllByType('ScrollView').filter(n => !n.props.horizontal).length, 0, 'only filter rows scroll; map gestures stay isolated');
    assert.equal(fullscreen.findAllByType('ScrollView').length, 2);
    assert.equal(fullscreen.findAllByType('Text').some(n => n.children.includes('Zatvori kartu')), false, 'close is an accessible icon without a large text button');
    assert.equal(fullscreen.findByType('NativeMap').props.style.flex, 1);
    assert.equal(h.root.findAllByType('NativeMap').length, 1);
    await h.run(() => fullscreen.props.onRequestClose());
    assert.equal(h.root.findByType('NativeMap').props.style.height, 380);
    await h.press('Otvori kartu preko cijelog zaslona'); await h.press('Zatvori kartu');
    assert.equal(h.root.findAllByType('Modal').filter(n => n.props.presentationStyle === 'fullScreen' && n.props.visible).length, 0);
    await h.press('Otvori kartu preko cijelog zaslona');
    await h.run(() => h.root.findByType('MapMarker').props.onPress());
    assert.equal(h.root.findByType('MapMarker').props.selected, true);
    assert.match(h.text(), /Otvori navigaciju/);
    assert.equal(h.root.findAllByType('Modal').filter(n => n.props.presentationStyle === 'fullScreen' && n.props.visible).length, 1);
    const nativeMap = h.root.findByType('NativeMap');
    await h.press('Uredi mjesto');
    assert.match(h.text(), /Uredi mjesto/);
    assert.equal(h.root.findAllByType('Modal').filter(n => n.props.presentationStyle === 'pageSheet').length, 0, 'editor stays inside fullscreen map');
    if (platform === 'android') {
      h.control.keyboardVisible = true;
      await h.run(() => fullscreen.props.onRequestClose());
      assert.equal(h.control.keyboardVisible, false);
      assert.ok(h.button('Spremi mjesto'), 'keyboard back retains editor draft');
    }
    await h.press('Zatvori obrazac');
    assert.equal(h.root.findByType('MapMarker').props.selected, true, 'selection remains after details/editor closes');
    assert.equal(h.root.findByType('NativeMap'), nativeMap, 'details do not remount the map');
    assert.equal(h.root.findAllByType('Modal').filter(n => n.props.presentationStyle === 'fullScreen' && n.props.visible).length, 1);
    await h.run(() => h.root.findByType('MapMarker').props.onPress());
    await h.run(() => fullscreen.props.onRequestClose());
    assert.doesNotMatch(h.text(), /Otvori navigaciju/);
    assert.equal(h.root.findAllByType('Modal').filter(n => n.props.presentationStyle === 'fullScreen' && n.props.visible).length, 1);
    const camera = { center: [16.2, 45.5], zoom: 11, bearing: 20, pitch: 10 };
    await h.run(() => nativeMap.props.onRegionDidChange({ nativeEvent: camera }));
    await h.press('Zatvori kartu');
    assert.deepEqual(h.root.findByType('MapCamera').props.initialViewState, camera);
    await h.press('Otvori kartu preko cijelog zaslona');
    assert.deepEqual(h.root.findByType('MapCamera').props.initialViewState, camera);
    await h.fill('Pretraži spremljena mjesta', 'no synthetic match');
    assert.equal(h.root.findAllByType('MapMarker').length, 0);
    assert.equal(h.root.findAllByType('Modal').filter(n => n.props.presentationStyle === 'fullScreen' && n.props.visible).length, 1);
    await h.fill('Pretraži spremljena mjesta', 'QA island');
    assert.equal(h.root.findAllByType('MapMarker').length, 1);

  } finally { await h.close(); }
});

test('map UI searches only on button, confirms exact candidate, saves coordinates and invalidates a renamed location', async () => {
  const h = await featureHarness('places', { requests: async path => path.endsWith('/search') ? { items: [point] } : config });
  try {
    await h.press('Dodaj mjesto'); await h.fill('Naziv mjesta', 'Synthetic cafe');
    assert.equal(h.control.apiCalls.length, 0);
    await h.press('Pronađi mjesto');
    assert.equal(h.control.apiCalls[0].body.city, 'QA island');
    assert.equal(h.control.apiCalls[0].body.name, 'Synthetic cafe');
    assert.equal(places.placeSnapshot(h.db).places.length, 0);
    await h.press(point.displayName); await h.press('Spremi mjesto');
    const saved = places.placeSnapshot(h.db).places[0]; assert.deepEqual(saved.location, point);
    await h.press('Karta');
    const marker = h.root.findByType('MapMarker'); assert.deepEqual(marker.props.lngLat, [15.98, 45.81]);
    await h.run(() => marker.props.onPress());
    assert.match(h.text(), /Otvori navigaciju/);
    await h.press('Uredi mjesto'); await h.fill('Naziv mjesta', 'Changed synthetic cafe');
    assert.doesNotMatch(h.text(), /Potvrđen položaj/); await h.press('Spremi mjesto');
    assert.equal(places.placeSnapshot(h.db).places[0].location, null);
  } finally { await h.close(); }
});

test('late search response cannot select the previous query; provider errors preserve the editable draft', async () => {
  let resolve;
  const h = await featureHarness('places', { requests: () => new Promise(r => { resolve = r; }) });
  try {
    await h.press('Dodaj mjesto'); await h.fill('Naziv mjesta', 'Old query');
    await h.press('Pronađi mjesto'); await h.fill('Naziv mjesta', 'Current query');
    await h.run(() => resolve({ items: [point] }));
    assert.ok(!h.button(point.displayName));
    h.control.requests = async () => { throw Error('Offline'); };
    await h.press('Pronađi mjesto'); assert.match(h.text(), /Nacrt je sačuvan/);
    assert.equal(h.root.findByProps({ accessibilityLabel: 'Naziv mjesta' }).props.value, 'Current query');
    await h.press('Spremi mjesto');
    assert.equal(places.placeSnapshot(h.db).places[0].name, 'Current query');
    assert.ok(!places.placeSnapshot(h.db).places[0].location);
  } finally { await h.close(); }
});

test('address-only and city-only searches allow explicit selection, naming and reopening on the map', async () => {
  const h = await featureHarness('places', { requests: async path => path.endsWith('/search') ? { items: [point] } : config });
  try {
    await h.press('Dodaj mjesto');
    await h.fill('Grad ili odredište za pretragu', '');
    assert.equal(h.button('Pronađi mjesto').props.disabled, true);
    await h.fill('Adresa', 'Sintetička ulica č ć ž š đ 12');
    await h.press('Pronađi mjesto');
    assert.deepEqual(h.control.apiCalls[0].body, { tripId: 'qa-trip', name: '', address: 'Sintetička ulica č ć ž š đ 12', city: '' });
    await h.press(point.displayName); await h.press('Spremi mjesto');
    const saved = places.placeSnapshot(h.db).places[0];
    assert.equal(saved.name, 'Synthetic cafe'); assert.deepEqual(saved.location, point);
    await h.refresh(); await h.press('Karta');
    assert.deepEqual(h.root.findByType('MapMarker').props.lngLat, [point.longitude, point.latitude]);
    await h.run(() => h.root.findByType('MapMarker').props.onPress());
    assert.match(h.text(), /Potvrđen|Otvori navigaciju/);
    await h.press('Uredi mjesto'); await h.fill('Naziv mjesta', ''); await h.fill('Adresa', '');
    await h.fill('Grad ili odredište za pretragu', 'Šibenik'); await h.press('Pronađi mjesto');
    assert.equal(h.control.apiCalls.at(-1).body.city, 'Šibenik');
  } finally { await h.close(); }
});

test('no-result differs from provider failure and changing the address discards stale candidates', async () => {
  const h = await featureHarness('places', { requests: async () => ({ items: [] }) });
  try {
    await h.press('Dodaj mjesto'); await h.fill('Naziv mjesta', 'Sintetičko mjesto');
    await h.press('Pronađi mjesto'); assert.match(h.text(), /Nema rezultata za unesene podatke/);
    assert.doesNotMatch(h.text(), /Pretraga trenutačno nije dostupna/);
    let resolve;
    h.control.requests = () => new Promise(r => { resolve = r; });
    await h.press('Pronađi mjesto'); await h.fill('Adresa', 'Druga sintetička adresa');
    await h.run(() => resolve({ items: [point] })); assert.ok(!h.button(point.displayName));
    h.control.requests = async () => { throw Error('Synthetic unavailable'); };
    await h.press('Pronađi mjesto'); assert.match(h.text(), /Pretraga trenutačno nije dostupna/);
    assert.doesNotMatch(h.text(), /Nema rezultata za unesene podatke/);
    assert.equal(h.root.findByProps({ accessibilityLabel: 'Adresa' }).props.value, 'Druga sintetička adresa');
  } finally { await h.close(); }
});

test('selected search result survives SQLite close/reopen and renders the same map marker and details', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'tripora-map-'));
  const databaseFile = join(folder, 'account.sqlite');
  let h;
  try {
    h = await featureHarness('places', { databaseFile, requests: async () => ({ items: [point] }) });
    await h.press('Dodaj mjesto'); await h.fill('Naziv mjesta', 'Sintetičko mjesto č ć ž š đ');
    await h.fill('Adresa', 'Sintetička ulica 12'); await h.press('Pronađi mjesto');
    await h.press(point.displayName); await h.press('Spremi mjesto');
    const pending = places.placeSnapshot(h.db).pending[0].operation;
    await h.close(); h = undefined;
    h = await featureHarness('places', { databaseFile, requests: async () => config });
    assert.deepEqual(places.placeSnapshot(h.db).pending[0].operation, pending);
    await h.press('Karta');
    const marker = h.root.findByType('MapMarker');
    assert.deepEqual(marker.props.lngLat, [point.longitude, point.latitude]);
    await h.run(() => marker.props.onPress());
    assert.match(h.text(), /Sintetičko mjesto č ć ž š đ/);
    assert.match(h.text(), /Otvori navigaciju/);
    await h.press('Označi posjećenim');
    const markerIcons = () => h.root.findByType('MapMarker').findAll(node => node.type?.name === 'Icon').map(node => node.props.name);
    assert.deepEqual(markerIcons(), ['pin', 'check']);
    assert.match(h.root.findByType('MapMarker').findByProps({ accessibilityRole: 'button' }).props.accessibilityLabel, / · Posjećeno$/);
    await h.press('Vrati na popis za posjetiti');
    assert.deepEqual(markerIcons(), ['pin']);
    assert.equal(places.placeSnapshot(h.db).places[0].visited, false);
  } finally { await h?.close(); rmSync(folder, { recursive: true, force: true }); }
});

 test('map filters combine category, visit status and accent-insensitive city/name/address; icons identify each category', async () => {
  const h = await featureHarness('places', { requests: async () => config });
  try {
    for (const [category, name, address, visited] of [
      ['place', 'Synthetic Museum', 'Test street, \u0160ibenik', false],
      ['food', 'Synthetic Cafe', 'Other street, Zadar', true],
      ['nightlife', 'Synthetic Bar', 'Night street, \u0160ibenik', false],
    ]) places.savePlace(h.db, 'qa-trip', { category, name, address, visited, notes: '', link: '', location: { ...point, displayName: address } }, require('node:crypto').randomUUID);
    await h.refresh(); await h.press('Karta');
    assert.equal(h.root.findAllByType('MapMarker').length, 3);
    const markers = h.root.findAllByType('MapMarker');
    const iconsByCategory = Object.fromEntries(markers.map(marker => [
      marker.findAllByType('View').find(n => n.props.accessibilityLabel)?.props.accessibilityLabel.split(':')[0],
      marker.findAll(n => n.type?.name === 'Icon')[0].props.name,
    ]));
    assert.deepEqual(iconsByCategory, { Mjesto: 'pin', Hrana: 'food', Izlasci: 'nightlife' });
    for (const marker of markers) assert.equal(marker.findAllByType('Text').length, 0, 'no initials in markers');
    await h.run(() => markers[0].props.onPress());
    await h.press('Zatvori obrazac');
    await h.run(() => h.root.findAllByType('MapMarker')[1].props.onPress());
    await h.press('Zatvori obrazac');
    assert.deepEqual(h.root.findAllByType('MapMarker').map(m => m.props.selected), [false, true, false]);
    await h.fill('Filtriraj grad, naziv ili adresu', 'sibenik');
    assert.equal(h.root.findAllByType('MapMarker').length, 2);
    await h.press('Hrana'); assert.equal(h.root.findAllByType('MapMarker').length, 0);
    await h.fill('Filtriraj grad, naziv ili adresu', 'ZADAR');
    assert.equal(h.root.findAllByType('MapMarker').length, 1);
    await h.press('Za posjetiti'); assert.equal(h.root.findAllByType('MapMarker').length, 0);
    await h.press('Posje\u0107eno'); assert.equal(h.root.findAllByType('MapMarker').length, 1);
    await h.fill('Filtriraj grad, naziv ili adresu', 'Synthetic Cafe');
    assert.equal(h.root.findAllByType('MapMarker').length, 1);
  } finally { await h.close(); }
});
