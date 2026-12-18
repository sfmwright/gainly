import { createRequire } from 'node:module';
import { expect, it, vi } from 'vitest';

const {createGainlyStorage} = createRequire(import.meta.url)('../assets/storage.js');

function memory(initial = {}) {
  const data = new Map(Object.entries(initial));
  const backend = {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value)
  };
  return {data, backend, storage:createGainlyStorage(() => backend)};
}

it.each([
  ['theme', 'gainly-theme', 'light', 'dark', 'dark'],
  ['playNotes', 'fretwise.playNotes.v1', 'true', false, 'false'],
  ['routines', 'fretwise.practiceRoutines.v1', '[1]', [2], '[2]'],
  ['folders', 'fretwise.exerciseFolders.v1', '["A"]', ['B'], '["B"]'],
  ['exercises', 'fretwise.customExercises.v1', '[]', [{id:1}], '[{"id":1}]'],
  ['patterns', 'gainly.strummingPatterns.v1', '[]', [{name:'Up'}], '[{"name":"Up"}]'],
  ['bests', 'gainly.skillGames.best.v1', '{}', {name:60}, '{"name":60}']
])('preserves the original %s key and wire format', (name, key, previous, next, raw) => {
  const {storage, data} = memory({[key]:previous});
  expect(storage[name].load()).toEqual(name === 'theme' ? previous : JSON.parse(previous));
  expect(storage[name].save(next)).toBe(true);
  expect([...data]).toEqual([[key, raw]]);
  expect(storage[name].load()).toEqual(next);
});

it('keeps the player-specific keys separate', () => {
  const {storage, data} = memory();
  for (const [tempo, player] of ['Scale','Mode','Pent'].entries()) {
    storage.scaleSettings(player).save({tempo:90 + tempo});
  }
  expect(Object.fromEntries(data)).toEqual({
    'gainly.scaleSettings.v1.Scale':'{"tempo":90}',
    'gainly.scaleSettings.v1.Mode':'{"tempo":91}',
    'gainly.scaleSettings.v1.Pent':'{"tempo":92}'
  });
});

it.each([null, 'broken JSON', 'null', 'false', '123', '"hello"'])(
  'returns fresh defaults for %s without overwriting the original', raw => {
    const backend = {getItem:() => raw, setItem:vi.fn()};
    const storage = createGainlyStorage(() => backend);
    storage.exercises.load().push(1);
    storage.bests.load().name = 1;
    expect(storage.exercises.load()).toEqual([]);
    expect(storage.bests.load()).toEqual({});
    expect(backend.setItem).not.toHaveBeenCalled();
  });

it('rejects a list where a record is expected and vice versa', () => {
  const {storage} = memory({'gainly.skillGames.best.v1':'[]','fretwise.practiceRoutines.v1':'{}'});
  expect(storage.bests.load()).toEqual({});
  expect(storage.routines.load()).toEqual([]);
});

it('handles blocked access before the backend can be obtained', () => {
  const storage = createGainlyStorage(() => { throw new Error('Denied'); });
  expect(storage.theme.load()).toBeNull();
  expect(storage.playNotes.load()).toBe(false);
  expect(storage.folders.load()).toEqual([]);
  expect(storage.theme.save('dark')).toBe(false);
});

it('reports encoding and quota failures and permits retry', () => {
  const {storage, backend} = memory({'fretwise.customExercises.v1':'[1]'});
  const cyclic = [];
  cyclic.push(cyclic);
  expect(storage.exercises.save(cyclic)).toBe(false);
  expect(storage.exercises.save(undefined)).toBe(false);
  vi.spyOn(backend,'setItem').mockImplementationOnce(() => { throw new Error('Full'); });
  expect(storage.exercises.save([2])).toBe(false);
  expect(storage.exercises.load()).toEqual([1]);
  expect(storage.exercises.save([2])).toBe(true);
  expect(storage.exercises.load()).toEqual([2]);
});
