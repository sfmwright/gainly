function scalePlaybackPlan(ascending, bpm, perBeat, iterations, countIn) {
  const sequence = ascending.concat(ascending.slice(0, -1).reverse());
  // Each descent lands on the next pass's first note.
  const cycle = sequence.length - 1;
  const total = cycle * iterations + 1;
  const bar = 4 * perBeat;
  return {
    total,
    bar,
    interval: 60 / bpm / perBeat,
    firstStep: countIn ? -bar : 0,
    noteAt(step) {
      return sequence[step === total - 1 ? cycle : step % cycle];
    }
  };
}

// Keep the script directly loadable from index.html and consumable by Node.
if (typeof module !== 'undefined') module.exports = {scalePlaybackPlan};

// One transport keeps the three fretboards from playing over one another.
const scaleTransport = (() => {
  let audio, active;

  function stop(player) {
    if (active && (!player || active.player === player)) {
      active.cancel();
      active = null;
    }
  }

  const saveSettings = new Map();

  // Position buttons and mode cards also change selections programmatically.
  function boardChanged(player) {
    stop(player);
    saveSettings.get(player)?.();
  }

  function remember(player, root, fields) {
    const key = 'gainly.scaleSettings.v1.' + player;
    let saved = {};
    try {
      const data = JSON.parse(localStorage.getItem(key));
      if (data && typeof data === 'object' && !Array.isArray(data)) saved = data;
    } catch { /* Storage may be unavailable or contain invalid JSON. */ }

    function save() {
      for (const [name, field] of Object.entries(fields)) {
        if (field.type === 'checkbox') saved[name] = field.checked;
        else if (field.validity.valid) saved[name] = field.value;
      }
      try {
        localStorage.setItem(key, JSON.stringify(saved));
      } catch { /* Keep the controls usable without persistent storage. */ }
    }

    for (const [name, field] of Object.entries(fields)) {
      const value = saved[name];
      if (field.type === 'checkbox') {
        if (typeof value === 'boolean') field.checked = value;
      } else if (typeof value === 'string') {
        const fallback = field.value;
        field.value = value;
        if (!field.value || !field.validity.valid) field.value = fallback;
      }
      field.addEventListener(field.type === 'number' ? 'input' : 'change', save);
    }
    if (Object.keys(saved).length) $(root).onchange();
    saveSettings.set(player, save);
  }

  function setup(player, board, root, octave, getNotes) {
    const play = $('#play' + player);
    const halt = $('#stop' + player);
    const drone = $('#' + player.toLowerCase() + 'Drone');
    const controls = document.createElement('div');
    controls.className = 'scale-timing';
    controls.innerHTML = `
      <label>Tempo (BPM) <input type="number" min="40" max="220" value="80" required></label>
      <label>Iterations <input type="number" min="1" max="99" value="1" required></label>
      <label>Subdivision
        <select>
          <option value="1">Quarter notes</option>
          <option value="2" selected>Eighth notes</option>
          <option value="3">Eighth-note triplets</option>
          <option value="4">Sixteenth notes</option>
          <option value="6">Sixteenth-note triplets</option>
        </select>
      </label>
      <label><input type="checkbox"> 4-beat count-in</label>
      <label><input type="checkbox" checked> Metronome</label>`;
    play.parentElement.before(controls);
    const inputs = [...controls.querySelectorAll('input, select'), drone];
    const [tempo, iterations, subdivision, countIn, click] = inputs;
    const boardFields = {
      Scale: ['scaleType', 'scaleDisplay'],
      Mode: ['modeselect', 'modeDisplay'],
      Pent: ['pentPosition', 'pentDisplay', 'pentBlues', 'pentNinth']
    };
    const fields = {tempo, iterations, subdivision, countIn, click, drone, root: $(root)};
    for (const id of boardFields[player]) fields[id] = $('#' + id);
    remember(player, root, fields);
    halt.onclick = () => stop(player);
    play.onclick = () => {
      if (!tempo.reportValidity() || !iterations.reportValidity()) return;
      const ascending = getNotes();
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context || !ascending.length) return;
      stop();
      audio ||= new Context();
      audio.resume();
      const perBeat = Number(subdivision.value);
      const {total, interval, bar, noteAt, firstStep} = scalePlaybackPlan(
        ascending, tempo.valueAsNumber, perBeat, iterations.valueAsNumber, countIn.checked
      );
      let step = firstStep;
      const start = audio.currentTime + 0.05 - step * interval;
      const nodes = new Set();
      const highlights = new Set();
      let timer, highlighted;

      function busy(value) {
        play.disabled = value;
        halt.disabled = !value;
        inputs.forEach(input => input.disabled = value);
      }

      const popup = countIn.checked ? $('#scaleCountIn') : null;
      if (popup) {
        const selected = selector => $(selector).selectedOptions[0].text;
        const shapeName = player === 'Pent' ? 'Minor pentatonic · ' + selected('#pentPosition')
          : selected(player === 'Mode' ? '#modeselect' : '#scaleType');
        $('#scaleCountInExercise').textContent = selected(root) + ' ' + shapeName;
        $('#scaleCountInGuidance').textContent = tempo.value + ' BPM · ' + subdivision.selectedOptions[0].text;
      }

      busy(true);
      active = {player, cancel() {
        clearTimeout(timer);
        if (popup) popup.hidden = true;
        highlights.forEach(clearTimeout);
        nodes.forEach(node => node.stop());
        highlighted?.classList.remove('playing');
        busy(false);
      }};

      function track(osc) {
        nodes.add(osc);
        osc.onended = () => nodes.delete(osc);
      }

      function tone(hz, when, duration, volume, attack, sustain = false) {
        const osc = audio.createOscillator();
        const gain = audio.createGain();
        osc.type = 'triangle';
        osc.frequency.value = hz;
        gain.gain.setValueAtTime(.001, when);
        gain.gain.linearRampToValueAtTime(volume, when + attack);
        if (sustain) gain.gain.setValueAtTime(volume, when + duration - .05);
        gain.gain.exponentialRampToValueAtTime(.001, when + duration);
        osc.connect(gain).connect(audio.destination);
        track(osc);
        osc.start(when);
        osc.stop(when + duration);
      }

      const hz = midi => 440 * 2 ** ((midi - 69) / 12);
      if (drone.checked) {
        const duration = total * interval;
        // Sustain until the last note, then release.
        tone(hz(octave + Number($(root).value)), start, duration, .07, .04, true);
      }

      function schedule() {
        const when = start + step * interval;
        const remaining = when - audio.currentTime;
        if (remaining > .1 || step === total) {
          timer = setTimeout(step === total ? () => stop(player) : schedule,
            Math.max(0, remaining - (step === total ? 0 : .08)) * 1000);
          return;
        }
        // Count in on quarter notes, then follow the selected subdivision.
        if (step < 0 || click.checked) {
          track(practiceClick(audio, step % bar === 0, step % perBeat !== 0, when));
        }
        if (step < 0) {
          const beats = -step / perBeat;
          const countdown = setTimeout(() => {
            highlights.delete(countdown);
            $('#scaleCountInBeat').textContent = beats;
            popup.hidden = false;
          }, Math.max(0, remaining * 1000));
          highlights.add(countdown);
        } else {
          const note = noteAt(step);
          tone(hz(note.midi), when, interval * .95, .14, .015);
          const highlightTimer = setTimeout(() => {
            highlights.delete(highlightTimer);
            if (popup) popup.hidden = true;
            highlighted?.classList.remove('playing');
            highlighted = $(board + ' [data-midi="' + note.midi + '"][data-string="' + note.string + '"]');
            highlightScaleNote(highlighted);
          }, Math.max(0, remaining * 1000));
          highlights.add(highlightTimer);
        }
        step += step < 0 ? perBeat : 1;
        timer = setTimeout(schedule, 25);
      }
      schedule();
    };
  }

  function shape(board) {
    const groups = new Map();
    all(board + ' .mode-shape').forEach(({dataset}) => {
      const position = Number(dataset.shapePosition);
      if (!groups.has(position)) groups.set(position, []);
      groups.get(position).push({midi: +dataset.midi, string: +dataset.string, fret: +dataset.fret});
    });
    const positions = [...groups.keys()].sort((a,b) => a - b);
    const first = positions.find(p => groups.get(p).length >= 17);
    return (groups.get(first) || []).sort((a,b) => b.string - a.string || a.fret - b.fret);
  }

  function init() {
    const host = document.createElement('div');
    host.id = 'scaleCountInHost';
    document.body.append(host);
    // practice.js loads after the fretboards are initialized.
    document.addEventListener('DOMContentLoaded', () => {
      host.innerHTML = countInBanner('scaleCountIn', 'scaleCountIn');
      const popup = $('#scaleCountIn');
      popup.onclick = event => { if (event.target === popup) stop(); };
      document.addEventListener('keydown', event => {
        if (!popup.hidden && event.key === 'Escape') stop();
      });
    });
    setup('Scale', '#scaleFret', '#scaleRoot', 48, () => shape('#scaleFret'));
    setup('Mode', '#modefret', '#modekey', 36, () => shape('#modefret'));
    setup('Pent', '#pentFret', '#pentRoot', 48, () => window.pentNotes);
  }
  return {init, stop, boardChanged};
})();
