import { beforeEach, describe, it, expect, vi } from 'vitest';
import { usePracticePage } from './practice-page.js';
import { browserScript } from './browser-script.js';

const page = usePracticePage('fretboard');
const { $, all, set } = page;
const source = browserScript('practice.js');
const action = name => $('[data-action="' + name + '"]').click();
const edit = name => $('[data-exercise-edit="' + name + '"]').click();
const field = (name, value) => set('[data-note-field="' + name + '"]', value);
const exercises = () => JSON.parse(page.window.localStorage.getItem('fretwise.customExercises.v1') || '[]');
const folders = () => JSON.parse(page.window.localStorage.getItem('fretwise.exerciseFolders.v1'));
const add = () => action('exercise-add-note');
const save = () => action('save-exercise');
function create() {
  action('new-exercise');
  set('#exerciseName', '  Chromatic  ', 'input');
  set('#exerciseDescription', 'Left hand', 'input');
  set('#exerciseGuidance', 'Stay relaxed', 'input');
}
function select(index, modifiers = {}) {
  $('[data-step-index="' + index + '"]').dispatchEvent(
    new page.window.MouseEvent('click', {bubbles: true, ...modifiers}));
}
function press(key, options = {}) {
  $('#exercisePreviewTab').dispatchEvent(
    new page.window.KeyboardEvent('keydown', {key, bubbles: true, cancelable: true, ...options}));
}
function folder(name) {
  page.window.prompt = () => name;
  action('new-exercise-folder');
}

beforeEach(() => {
  $('#exercises').classList.add('on');
  page.window.alert = vi.fn();
  page.window.eval(source);
});

describe('exercise validation and saving', () => {
  it('explains each missing field and preserves earlier input', () => {
    action('new-exercise');
    for (const [id, error] of [['exerciseName', 'name'], ['exerciseDescription', 'description'],
      ['exerciseGuidance', 'guidance']]) {
      save();
      expect($('.exercise-builder-error').textContent).toContain(error);
      expect(page.window.document.activeElement.id).toBe(id);
      set('#' + id, id, 'input');
    }
    save();
    expect($('.exercise-builder-error').textContent).toContain('at least one step');
    expect(exercises()).toEqual([]);
    add();
    save();
    expect(exercises()[0]).toMatchObject({name: 'exerciseName', description: 'exerciseDescription'});
  });

  it('edits an exercise in place and discards changes on cancel', () => {
    create();
    add();
    set('#exerciseSubdivision', 'triplet');
    save();
    const [original] = exercises();
    expect(original).toMatchObject({name: 'Chromatic', defaultSubdivision: 'triplet'});
    action('edit-exercise');
    add();
    action('cancel-exercise');
    expect(exercises()).toEqual([original]);
    action('edit-exercise');
    set('#exerciseName', 'Updated', 'input');
    save();
    expect(exercises()).toEqual([{...original, name: 'Updated'}]);
  });

  it('does not save a cancelled draft after a failed storage write', () => {
    create();
    add();
    const storage = page.window.Storage.prototype;
    const write = storage.setItem;
    storage.setItem = function(key, value) {
      if (key === 'fretwise.customExercises.v1') throw new Error('Storage full');
      write.call(this, key, value);
    };
    save();
    expect($('.exercise-builder-error').textContent).toContain('storage');
    storage.setItem = write;
    action('cancel-exercise');
    create();
    set('#exerciseName', 'Second', 'input');
    add();
    save();
    expect(exercises().map(ex => ex.name)).toEqual(['Second']);
  });

  it('saves only one copy when retrying after storage becomes available', () => {
    create();
    add();
    const storage = page.window.Storage.prototype;
    const write = storage.setItem;
    storage.setItem = () => { throw new Error('Storage full'); };
    save();
    storage.setItem = write;
    save();
    expect(exercises().map(ex => ex.name)).toEqual(['Chromatic']);
  });
});

describe('step editing', () => {
  beforeEach(create);
  it('applies properties to a range and preserves individual fingering', () => {
    add();
    field('finger', '2');
    add();
    field('finger', '4');
    select(0);
    select(1, {shiftKey: true});
    expect($('[data-note-field="finger"] option:checked').textContent).toBe('Mixed values');
    field('fret', 5);
    field('technique', 'slide-in');
    field('duration', 'dotted-quarter');
    field('message', '  Slide  ');
    save();
    const steps = exercises()[0].notes;
    expect(steps.map(n => n.finger)).toEqual([2, 4]);
    for (const step of steps) expect(step).toMatchObject({
      fret: 5, technique: 'slide-in', duration: 'dotted-quarter', message: 'Slide'
    });
  });

  it('groups distinct strings, edits a chord and keeps copied tones independent', () => {
    add();
    field('message', 'Start');
    add();
    select(0, {ctrlKey: true});
    expect($('[data-exercise-edit="group"]').disabled).toBe(true);
    select(1);
    field('string', 'A');
    select(0, {ctrlKey: true});
    edit('group');
    expect(all('[data-chord-tone]')).toHaveLength(2);
    expect($('[data-chord-tone="0"] option[value="A"]')).toBeNull();
    field('strum', 'true');
    edit('copy');
    edit('paste');
    set('[data-chord-tone="0"] [data-note-field="fret"]', 7);
    set('[data-chord-tone="1"] [data-note-field="string"]', 'D');
    edit('ungroup');
    save();
    const [chord, first, second] = exercises()[0].notes;
    expect(chord).toMatchObject({type: 'chord', strum: true, tones: [{fret: 0}, {string: 'A'}]});
    expect(first).toMatchObject({type: 'note', fret: 7, message: 'Start'});
    expect(second).toMatchObject({string: 'D', message: ''});
  });

  it('moves a non-contiguous selection and restores order before deleting it', () => {
    for (const fret of [1, 2, 3, 4]) { add(); field('fret', fret); }
    select(1);
    select(3, {ctrlKey: true});
    edit('earlier');
    expect(all('[data-step-index].selected').map(el => el.dataset.stepIndex)).toEqual(['0', '2']);
    edit('earlier');
    edit('later');
    edit('later');
    edit('delete');
    save();
    expect(exercises()[0].notes.map(n => n.fret)).toEqual([1, 3]);
  });

  it('retains ringing rests and fills a partial bar with silent rests', () => {
    set('#exerciseAddNoteDuration', 'quarter');
    add();
    action('exercise-add-rest');
    field('letRing', 'true');
    action('fill-exercise-bar');
    save();
    expect(exercises()[0].notes).toMatchObject([
      {duration: 'quarter'}, {type: 'rest', letRing: true},
      {type: 'rest', duration: 'half', letRing: false}
    ]);
  });

  it.each([['h', 'hammer-on'], ['p', 'pull-off'], ['t', 'tap'], ['l', 'legato'],
    ['d', 'downstroke'], ['u', 'upstroke']])('sets %s from the keyboard', (key, technique) => {
    add();
    press(key);
    save();
    expect(exercises()[0].notes[0].technique).toBe(technique);
  });

  it('clamps fret changes and cycles bend sizes and fingers', () => {
    add();
    press('ArrowDown');
    press('4');
    press('l');
    press('l');
    add();
    field('fret', 33);
    press('ArrowUp');
    press('1');
    press('0');
    for (const value of ['bend-1', 'bend-2', 'bend-3', 'bend-4', '']) {
      press('b');
      expect($('[data-note-field="technique"]').value).toBe(value);
    }
    save();
    expect(exercises()[0].notes).toMatchObject([
      {fret: 0, finger: 4, technique: ''}, {fret: 24, finger: null, technique: ''}
    ]);
  });
});

describe('exercise folders', () => {
  it('creates normalized paths, rejects duplicate folders and deletes only empty leaves', () => {
    folder(' Technique // Picking / ');
    expect(folders()).toEqual(['Technique', 'Technique / Picking']);
    folder('technique/picking');
    expect(page.window.alert).toHaveBeenCalledWith('That folder already exists.');
    expect($('[data-action="delete-exercise-folder"][data-folder="Technique"]').disabled).toBe(true);
    $('[data-action="delete-exercise-folder"][data-folder="Technique / Picking"]').click();
    expect(folders()).toEqual(['Technique']);
  });

  it('renames nested exercises and preserves unrelated folders', () => {
    folder('Chords / Open');
    folder('Chords II');
    create();
    set('#exerciseFolderPath', 'Chords / Open');
    add();
    save();
    page.window.prompt = () => 'Rhythm';
    $('[data-action="rename-exercise-folder"][data-folder="Chords"]').click();
    expect(folders().sort()).toEqual(['Chords II', 'Rhythm', 'Rhythm / Open']);
    expect(exercises()[0].folderPath).toBe('Rhythm / Open');
  });

  it.each(['Other', 'Bad / name', '  '])('rejects an invalid rename to %s', name => {
    folder('First');
    folder('Other');
    page.window.prompt = () => name;
    $('[data-action="rename-exercise-folder"][data-folder="First"]').click();
    expect(folders()).toEqual(['First', 'Other']);
  });
});
