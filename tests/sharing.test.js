import { browserScript } from './browser-script.js';
import { JSDOM } from 'jsdom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const script = browserScript('practice.js');
const keys = {
  exercises: 'fretwise.customExercises.v1',
  folders: 'fretwise.exerciseFolders.v1',
  routines: 'fretwise.practiceRoutines.v1'
};
const exercise = {
  id: 'original', name: 'A & B', description: 'Picking', guidance: 'Play slowly',
  folderPath: '', timeSignature: '4/4', defaultSubdivision: 'eighth',
  notes: [
    {type: 'note', string: 'low-E', fret: 0, technique: 'downstroke', finger: null,
      duration: 'eighth-triplet', message: 'Start'},
    {type: 'chord', duration: 'dotted-quarter', strum: true, message: '', tones: [
      {string: 'high-e', fret: 24, technique: 'tap', finger: 4},
      {string: 'B', fret: 3, technique: '', finger: 1}
    ]},
    {type: 'rest', duration: 'sixteenth', letRing: true, message: 'Hold'}
  ]
};
const set = {exerciseId: exercise.id, reps: 3, tempo: 90, countIn: 4,
  countInBetweenReps: true, subdivision: 'triplet'};
const routine = {name: 'Warm up', sets: [set, {...set, tempo: 120, countInBetweenReps: false}]};
const header = {format: 'fretwise-share', version: 1};
const single = {...header, kind: 'exercise', exercise};
const bundle = {...header, kind: 'routine', routine, exercises: [exercise]};
const group = {...header, kind: 'exercise-group', folders: ['Scales / Empty'],
  exercises: [{...exercise, folderPath: 'Scales / Minor'}]};

let win, before;
function library() {
  return Object.fromEntries(Object.entries(keys).map(([name, key]) =>
    [name, JSON.parse(win.localStorage.getItem(key))]));
}

beforeEach(() => {
  // Use the real UI handlers and a fresh storage area for every test.
  win = new JSDOM('<div id="practiceApp"></div><div id="exerciseApp"></div>', {
    url: 'https://gainly.test/', runScripts: 'outside-only'
  }).window;
  win.localStorage.setItem(keys.exercises, JSON.stringify([exercise]));
  win.localStorage.setItem(keys.folders, JSON.stringify(['Existing']));
  win.localStorage.setItem(keys.routines, JSON.stringify([{id: 'local', ...routine}]));
  win.eval(browserScript('assets/storage.js'));
  win.eval(browserScript('assets/fretboard.js'));
  win.eval(script);
  before = library();
});
afterEach(() => win.close());

async function importFile(data, kind = 'exercise') {
  const file = new win.File([typeof data === 'string' ? data : JSON.stringify(data)], 'test.json');
  let picker;
  win.HTMLInputElement.prototype.click = function() { picker = this; };
  win.document.querySelector('[data-action="import-' + kind + '"]').click();
  Object.defineProperty(picker, 'files', {value: [file]});
  const status = () => win.document.getElementById(kind + 'ShareStatus').textContent;
  await new Promise(resolve => {
    const observer = new win.MutationObserver(() => {
      if (status()) {
        observer.disconnect();
        resolve();
      }
    });
    observer.observe(win.document.body, {childList: true, subtree: true});
    picker.dispatchEvent(new win.Event('change'));
  });
  return status();
}

async function exportFile(kind, filter = '') {
  let blob;
  win.URL.createObjectURL = data => { blob = data; return 'blob:test'; };
  win.HTMLAnchorElement.prototype.click = () => {};
  win.document.querySelector('[data-action="export-' + kind + '"]' + filter).click();
  return JSON.parse(await blob.text());
}

describe('sharing round trips', () => {
  it('preserves note, strummed chord, rest and performance details under a fresh ID', async () => {
    const file = await exportFile('exercise');
    expect(file).toEqual(single);
    expect(await importFile(file)).toMatch(/imported/);
    const [original, copy] = library().exercises;
    expect(original).toEqual(exercise);
    expect(copy.id).not.toBe(original.id);
    expect(copy).toEqual({...original, id: copy.id});
  });

  it('accepts numeric text in older routine sets and saves numbers', async () => {
    const sets = [{...set, reps: '3', tempo: '90', countIn: '4'}];
    expect(await importFile({...bundle, routine: {...routine, sets}}, 'routine')).toMatch(/imported/);
    const {exercises, routines} = library();
    expect(routines[1].sets).toEqual([{...set, exerciseId: exercises[1].id}]);
  });

  it('accepts the lower and upper bounds of routine settings', async () => {
    const sets = [{...set, reps: 1, tempo: 40, countIn: 0}, {...set, reps: 50, tempo: 220, countIn: 30}];
    expect(await importFile({...bundle, routine: {...routine, sets}}, 'routine')).toMatch(/imported/);
    const {exercises, routines} = library();
    expect(routines[1].sets).toEqual(sets.map(s => ({...s, exerciseId: exercises[1].id})));
  });

  it('preserves a legacy exercise without a folder or a ringing flag', async () => {
    const notes = [{type: 'rest', duration: 'half'}];
    const file = {...single, exercise: {...exercise, folderPath: undefined, notes}};
    expect(await importFile(file)).toMatch(/imported/);
    expect(library().exercises[1]).toMatchObject({folderPath: '', notes: [{letRing: false}]});
  });

  it('round trips each set’s warning choice', async () => {
    const sets = ['always','off','countIn'].map(lastWarning => ({...set, lastWarning}));
    expect(await importFile({...bundle, routine:{...routine, sets}}, 'routine')).toMatch(/imported/);
    const imported = library().routines[1];
    const file = await exportFile('routine', '[data-id="' + imported.id + '"]');
    expect(file.routine.sets.map(s => s.lastWarning)).toEqual(['always','off','countIn']);
  });

  it('exports repeated dependencies once and remaps every set to the new exercise', async () => {
    const file = await exportFile('routine');
    expect(file).toEqual(bundle);
    expect(await importFile(file, 'routine')).toMatch(/imported/);
    const {exercises, routines} = library();
    expect(exercises).toHaveLength(2);
    expect(routines).toHaveLength(2);
    expect(routines[0]).toEqual(before.routines[0]);
    expect(routines[1].id).not.toBe(routines[0].id);
    expect(exercises[1].id).not.toBe(exercise.id);
    expect(routines[1].sets).toEqual(routine.sets.map(s => ({...s, exerciseId: exercises[1].id})));
  });

  it('keeps nested and empty folders and scopes folder exports to their subtree', async () => {
    expect(await importFile(group)).toMatch(/imported/);
    expect(library().folders).toEqual(expect.arrayContaining(['Existing', 'Scales', 'Scales / Minor', 'Scales / Empty']));
    const file = await exportFile('exercise-group', '[data-folder="Scales"]');
    expect(file.folders.sort()).toEqual(['Scales', 'Scales / Empty', 'Scales / Minor']);
    expect(file.exercises).toEqual([library().exercises[1]]);
    expect((await exportFile('exercise-group', ':not([data-folder])')).exercises).toHaveLength(2);
  });
});

describe('invalid files leave existing data untouched', () => {
  it.each([
    ['malformed JSON', '{'],
    ['unsupported format', {...single, format: 'other'}],
    ['unsupported version', {...single, version: 2}],
    ['wrong kind', bundle],
    ['missing exercise', {...single, exercise: null}],
    ['empty group', {...group, folders: [], exercises: []}],
    ['invalid folder', {...group, folders: [' / ']}],
    ['duplicate group IDs', {...group, exercises: [exercise, exercise]}],
    ['invalid second exercise', {...group, exercises: [exercise, {id: 'broken'}]}]
  ])('rejects %s', async (_, file) => {
    expect(await importFile(file)).not.toMatch(/imported/);
    expect(library()).toEqual(before);
  });

  it('rejects files over 5 MiB before parsing them', async () => {
    expect(await importFile(' '.repeat(5 * 1024 * 1024 + 1))).toMatch(/5 MB/);
    expect(library()).toEqual(before);
  });

  it.each([
    ['blank name', {name: '  '}],
    ['missing ID', {id: ''}],
    ['unsupported meter', {timeSignature: '0/0'}],
    ['unknown subdivision', {defaultSubdivision: 'unknown'}],
    ['non-text folder', {folderPath: ['folder']}],
    ['empty sequence', {notes: []}],
    ['oversized sequence', {notes: Array(1001).fill(exercise.notes[0])}],
    ['excessive guidance', {guidance: 'x'.repeat(10001)}]
  ])('rejects exercise with %s', async (_, fields) => {
    expect(await importFile({...single, exercise: {...exercise, ...fields}})).toMatch(/invalid/);
    expect(library()).toEqual(before);
  });

  it.each([
    ['negative fret', {fret: -1}], ['fret above 24', {fret: 25}], ['fractional fret', {fret: 2.5}],
    ['invalid string', {string: 'H'}], ['invalid finger', {finger: 5}], ['boolean finger', {finger: true}],
    ['unknown technique', {technique: 'unknown'}], ['unknown duration', {duration: 'forever'}],
    ['oversized message', {message: 'x'.repeat(101)}], ['unknown step', {type: 'other'}],
    ['non-boolean ringing', {type: 'rest', letRing: 'false'}],
    ['non-boolean strum', {...exercise.notes[1], strum: 'false'}],
    ['duplicate chord strings', {type: 'chord', tones: [exercise.notes[0], exercise.notes[0]]}]
  ])('rejects %s', async (_, fields) => {
    const notes = [{...exercise.notes[0], ...fields}];
    expect(await importFile({...single, exercise: {...exercise, notes}})).toMatch(/invalid/);
    expect(library()).toEqual(before);
  });

  it.each([
    ['missing dependency', {exercises: [{...exercise, id: 'another'}]}],
    ['duplicate dependency', {exercises: [exercise, exercise]}],
    ['empty routine', {routine: {...routine, sets: []}}],
    ['more than 100 sets', {routine: {...routine, sets: Array(101).fill(set)}}]
  ])('rejects a routine with %s', async (_, fields) => {
    expect(await importFile({...bundle, ...fields}, 'routine')).toMatch(/invalid|missing|duplicate/);
    expect(library()).toEqual(before);
  });

  it.each([
    ['tempo', 39], ['tempo', 221], ['reps', 0], ['reps', 51], ['reps', true],
    ['lastWarning', 'unknown'], ['lastWarning', ['always']], ['tempo', [90]], ['countIn', null], ['countIn', ''], ['countIn', -1], ['countIn', 31], ['countInBetweenReps', 'false'], ['subdivision', 'unknown']
  ])('rejects set field %s = %j', async (name, value) => {
    const sets = [set, {...set, [name]: value}];
    expect(await importFile({...bundle, routine: {...routine, sets}}, 'routine')).toMatch(/invalid/);
    expect(library()).toEqual(before);
  });
});

describe('failed storage writes', () => {
  it.each([
    ['folders', group, 'exercise'], ['exercises', group, 'exercise'],
    ['exercises', single, 'exercise'], ['routines', bundle, 'routine']
  ])('rolls back when saving %s fails (case %#)', async (target, file, kind) => {
    const write = win.Storage.prototype.setItem;
    win.Storage.prototype.setItem = function(key, value) {
      if (key === keys[target]) throw new win.DOMException('Full', 'QuotaExceededError');
      write.call(this, key, value);
    };
    expect(await importFile(file, kind)).toMatch(/storage/);
    expect(library()).toEqual(before);
    expect(await exportFile('routine')).toEqual(bundle);
  });
});
