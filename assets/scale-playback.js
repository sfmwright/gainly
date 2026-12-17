// One transport keeps the three fretboards from playing over one another.
const scaleTransport = (() => {
  let audio, active;

  function stop(player) {
    if (active && (!player || active.player === player)) {
      active.cancel();
      active = null;
    }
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
      <label><input type="checkbox"> 4-beat count-in</label>
      <label><input type="checkbox" checked> Metronome</label>
      <small>2 notes per beat</small>`;
    play.parentElement.before(controls);
    const inputs = [...controls.querySelectorAll('input'), drone];
    const [tempo, iterations, countIn, click] = inputs;
    halt.onclick = () => stop(player);
    play.onclick = () => {
      if (!tempo.reportValidity() || !iterations.reportValidity()) return;
      const ascending = getNotes();
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context || !ascending.length) return;
      stop();
      audio ||= new Context();
      audio.resume();
      const sequence = ascending.concat(ascending.slice(0, -1).reverse());
      // Each descent lands on the next pass's first note.
      const cycle = sequence.length - 1;
      const total = cycle * iterations.valueAsNumber + 1;
      const eighth = 30 / tempo.valueAsNumber;
      let step = countIn.checked ? -8 : 0;
      const start = audio.currentTime + 0.05 - step * eighth;
      const nodes = new Set();
      let timer, highlightTimer, highlighted;

      function busy(value) {
        play.disabled = value;
        halt.disabled = !value;
        inputs.forEach(input => input.disabled = value);
      }

      busy(true);
      active = {player, cancel() {
        clearTimeout(timer);
        clearTimeout(highlightTimer);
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
        const duration = total * eighth;
        // Sustain until the last eighth, then release.
        tone(hz(octave + Number($(root).value)), start, duration, .07, .04, true);
      }

      function schedule() {
        const when = start + step * eighth;
        const remaining = when - audio.currentTime;
        if (remaining > .1 || step === total) {
          timer = setTimeout(step === total ? () => stop(player) : schedule,
            Math.max(0, remaining - (step === total ? 0 : .08)) * 1000);
          return;
        }
        // Count in on quarter notes, then follow the eighth-note subdivision.
        if (step < 0 ? step % 2 === 0 : click.checked) {
          track(practiceClick(audio, step % 8 === 0, step % 2 !== 0, when));
        }
        if (step >= 0) {
          const note = sequence[step === total - 1 ? cycle : step % cycle];
          tone(hz(note.midi), when, eighth * .95, .14, .015);
          highlightTimer = setTimeout(() => {
            highlighted?.classList.remove('playing');
            highlighted = $(board + ' [data-midi="' + note.midi + '"][data-string="' + note.string + '"]');
            highlightScaleNote(highlighted);
          }, Math.max(0, remaining * 1000));
        }
        step++;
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
    setup('Scale', '#scaleFret', '#scaleRoot', 48, () => shape('#scaleFret'));
    setup('Mode', '#modefret', '#modekey', 36, () => shape('#modefret'));
    setup('Pent', '#pentFret', '#pentRoot', 48, () => window.pentNotes);
  }
  return {init, stop};
})();
