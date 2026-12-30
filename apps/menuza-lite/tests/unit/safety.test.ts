import { samplePhotoUrl } from '../../src/services/demo/demoArt';
import { createDemoDb } from '../../src/services/demo/demoData';
import { crc32 } from 'node:zlib';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, errorMessage } from '../../src/services/api';
import { reportProblem, watchProblems } from '../../src/services/problems';
import type { Business } from '../../src/types';
import { menuBackup, toCsv } from '../../src/utils/menuBackup';
import { zip } from '../../src/utils/zip';
import { createTestApi, signIn } from '../support/renderApp';
import { totp } from '../support/totp';

const read = (blob: Blob) => new Promise<DataView>((resolve) => {
  const reader = new FileReader();
  reader.onload = () => resolve(new DataView(reader.result as ArrayBuffer));
  reader.readAsArrayBuffer(blob);
});

describe('menu backup', () => {
  it('writes a table that keeps Tamil, commas and line breaks, and never runs as a formula', () => {
    expect(toCsv([['Dish', 'Price'], ['தோசை, "ghee"', 90.5], ['=1+1', null], ['a\nb', 0]])).toBe('\uFEFFDish,Price\r\n"தோசை, ""ghee""",90.5\r\n\'=1+1,\r\n"a\nb",0\r\n');
  });

  it('packs files whose names, sizes, positions and checksums are right', async () => {
    const entries = [{ name: 'dishes.csv', bytes: new TextEncoder().encode('தோசை') }, { name: 'pictures/001-dosa.webp', bytes: new Uint8Array([1, 2, 3, 250]) }];
    const file = await read(zip(entries, new Date(2026, 11, 29, 16, 5)));
    const end = file.byteLength - 22;
    expect([file.getUint32(end, true), file.getUint16(end + 10, true)]).toEqual([0x06054b50, 2]);
    let at = file.getUint32(end + 16, true);
    for (const { name, bytes } of entries) {
      expect(file.getUint32(at, true)).toBe(0x02014b50);
      expect(file.getUint32(at + 16, true)).toBe(crc32(bytes));
      const start = file.getUint32(at + 42, true);
      const nameLength = file.getUint16(start + 26, true);
      expect(new TextDecoder().decode(new Uint8Array(file.buffer, start + 30, nameLength))).toBe(name);
      expect([...new Uint8Array(file.buffer, start + 30 + nameLength, file.getUint32(start + 18, true))]).toEqual([...bytes]);
      at += 46 + nameLength;
    }
    expect(at).toBe(end);
  });

  it('holds the whole menu, and goes on without a picture that cannot be fetched', async () => {
    const api = createTestApi();
    await signIn(api);
    const business = (await api.business.getMine()) as Business;
    const items = await api.menu.listItems(business.id);
    const [first, second] = items;
    // The sample dishes come with drawings; only the cover and the two pictures below should be fetched.
    for (const item of items) await api.menu.updateItem(item.id, { imagePath: null });
    for (const [item, path] of [[first, 'x/item-1.webp'], [second, 'x/item-2.jpg']] as const) await api.menu.updateItem(item?.id ?? '', { imagePath: path });
    vi.spyOn(api.images, 'download').mockImplementation(async (path) => {
      if (path.endsWith('.jpg')) throw new ApiError('not_found', 'gone');
      return new Uint8Array([7]);
    });
    const { entries, dishes, missing } = await menuBackup(api, business, new Date());
    expect([dishes, missing]).toEqual([items.length, 1]);
    expect(entries.map((entry) => entry.name)).toEqual(['READ ME.txt', 'dishes.csv', 'combos.csv', 'packages.csv', 'backup.json', 'pictures/001-cover.webp', 'pictures/002-ghee-podi-idli.webp']);
    const text = (name: string) => new TextDecoder().decode(entries.find((entry) => entry.name === name)?.bytes);
    expect(text('dishes.csv').trim().split('\r\n')).toHaveLength(items.length + 1);
    expect(text('dishes.csv')).toContain('Chicken Biryani,சிக்கன் பிரியாணி');
    expect(text('dishes.csv')).toMatch(/Chicken Biryani,.*,260,Yes,160,Non-veg/);
    expect(text('combos.csv')).toContain('Lunch Combo,மதிய காம்போ,289,Chicken Biryani + Filter Coffee,Yes');
    expect(JSON.parse(text('backup.json'))).toMatchObject({ version: 1, business: { id: business.id }, items: expect.arrayContaining([expect.objectContaining({ nameEn: 'Masala Dosa', price: 110 })]) });
  });
});

describe('problem reports', () => {
  let stop = () => undefined as void;
  afterEach(() => stop());

  it('sends each unexpected fault once, and leaves out expected ones', () => {
    const report = vi.fn(async () => undefined);
    stop = watchProblems(report);
    errorMessage(new ApiError('conflict', 'Taken'));
    errorMessage(new TypeError('Failed to fetch'));
    reportProblem('crash', new Error('Failed to fetch dynamically imported module: /assets/x.js'));
    reportProblem('service', { code: '', message: 'TypeError: Failed to fetch' });
    expect(report).not.toHaveBeenCalled();
    errorMessage(new RangeError('Invalid array length'));
    errorMessage(new RangeError('Invalid array length'));
    reportProblem('service', { code: 'PGRST202', message: 'Could not find the function' });
    expect(report.mock.calls).toEqual([
      [{ kind: 'crash', message: expect.stringContaining('RangeError: Invalid array length'), page: '/' }],
      [{ kind: 'service', message: 'PGRST202: Could not find the function', page: '/' }],
    ]);
    for (let n = 0; n < 20; n++) reportProblem('crash', new Error(`Fault ${n}`));
    expect(report).toHaveBeenCalledTimes(5);
  });

  it('tells of a database that is too slow, which is not a lost connection', () => {
    const report = vi.fn(async () => undefined);
    stop = watchProblems(report);
    reportProblem('service', { code: '57014', message: 'canceling statement due to statement timeout' });
    reportProblem('service', { code: 'PGRST003', message: 'Timed out acquiring connection from connection pool.' });
    expect(report).toHaveBeenCalledTimes(2);
  });

  it('counts faults in our own files only', () => {
    const report = vi.fn(async () => undefined);
    stop = watchProblems(report);
    window.dispatchEvent(new ErrorEvent('error', { filename: 'chrome-extension://abc/x.js', error: new Error('Theirs') }));
    expect(report).not.toHaveBeenCalled();
    window.dispatchEvent(new ErrorEvent('error', { filename: `${window.location.origin}/assets/index.js`, error: new Error('Ours') }));
    expect(report).toHaveBeenCalledOnce();
  });
});

it('makes the codes of the RFC 6238 test table', () => {
  const key = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
  expect([totp(key, 59_000), totp(key, 1_111_111_109_000)]).toEqual(['287082', '081804']);
});

it('finds the file of every sample dish that has a photo', () => {
  const { items } = createDemoDb(Date.now());
  expect(items.filter((item) => item.imagePath && !samplePhotoUrl(item.imagePath)).map((item) => item.nameEn)).toEqual([]);
});
