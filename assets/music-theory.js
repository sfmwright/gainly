// Pitch classes use C = 0. Keep this classic script usable from file:// and Node.
const GainlyTheory = (() => {
  const scales = {
    'Major': [0,2,4,5,7,9,11],
    'Natural minor': [0,2,3,5,7,8,10],
    'Harmonic minor': [0,2,3,5,7,8,11],
    'Melodic minor': [0,2,3,5,7,9,11]
  };
  // Ionian through Locrian, in the same order as the mode selector.
  const modes = [
    [0,2,4,5,7,9,11],
    [0,2,3,5,7,9,10],
    [0,1,3,5,7,8,10],
    [0,2,4,6,7,9,11],
    [0,2,4,5,7,9,10],
    [0,2,3,5,7,8,10],
    [0,1,3,5,6,8,10]
  ];
  const chords = {
    'Major': [[0,'R'],[4,'3'],[7,'5']],
    'Minor': [[0,'R'],[3,'♭3'],[7,'5']],
    'Diminished': [[0,'R'],[3,'♭3'],[6,'♭5']],
    'Augmented': [[0,'R'],[4,'3'],[8,'♯5']],
    'Sus 2': [[0,'R'],[2,'2'],[7,'5']],
    'Sus 4': [[0,'R'],[5,'4'],[7,'5']],
    'Dominant 7': [[0,'R'],[4,'3'],[7,'5'],[10,'♭7']],
    'Major 7': [[0,'R'],[4,'3'],[7,'5'],[11,'7']],
    'Minor 7': [[0,'R'],[3,'♭3'],[7,'5'],[10,'♭7']],
    'Half diminished 7': [[0,'R'],[3,'♭3'],[6,'♭5'],[10,'♭7']],
    'Diminished 7': [[0,'R'],[3,'♭3'],[6,'♭5'],[9,'♭♭7']],
    'Major 6': [[0,'R'],[4,'3'],[7,'5'],[9,'6']],
    'Minor 6': [[0,'R'],[3,'♭3'],[7,'5'],[9,'6']]
  };
  const extensions = [[13,'♭9'],[14,'9'],[15,'♯9'],[17,'11'],[18,'♯11'],[20,'♭13'],[21,'13']];
  const majorNames = ['C','G','D','A','E','B','F#','C#','Ab','Eb','Bb','F'];
  const minorNames = ['A','E','B','F#','C#','G#','D#','A#','F','C','G','D'];
  const fifths = [0,7,2,9,4,11,6,1,8,3,10,5];

  function pitches(root, intervals) {
    return intervals.map(interval => (root + interval) % 12);
  }

  function parentMajor(root, mode) {
    return (root - scales.Major[mode] + 12) % 12;
  }

  function pentatonic(blues, ninth) {
    const intervals = [0, 3, 5, 7, 10];
    if (blues) intervals.push(6);
    if (ninth) intervals.push(2);
    return intervals;
  }

  function circleKey(index, minor) {
    const major = fifths[index];
    const root = minor ? (major + 9) % 12 : major;
    const scale = minor ? scales['Natural minor'] : scales.Major;
    const qualities = minor ? ['m','°','','m','m','',''] : ['','m','m','','','m','°'];
    const notes = pitches(root, scale);
    const triads = notes.map((_, degree) =>
      [0, 2, 4].map(offset => notes[(degree + offset) % notes.length])
    );
    return {root, scale, qualities, triads};
  }

  function buildChord(root, quality, extras = []) {
    const components = chords[quality].concat(extensions.filter(([n]) => extras.includes(n)));
    // Show all degree names, but require each distinct pitch only once on the fretboard.
    const unique = components.filter(([n], i) =>
      components.findIndex(([other]) => other % 12 === n % 12) === i
    );
    return {components, unique, pitchSet: pitches(root, unique.map(([n]) => n))};
  }

  return {
    scales, modes, chords, extensions, majorNames, minorNames, fifths,
    pitches, parentMajor, pentatonic, circleKey, buildChord
  };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = GainlyTheory;
