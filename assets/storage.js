// Synchronous local persistence. Resolve the backend lazily because even
// accessing window.localStorage can throw when browser storage is blocked.
function createGainlyStorage(getBackend) {
  function entry(key, decode, encode) {
    return {
      load() {
        try {
          const raw = getBackend().getItem(key);
          return decode(raw);
        } catch {
          return decode(null);
        }
      },
      save(value) {
        try {
          const raw = encode(value);
          if (typeof raw !== 'string') return false;
          getBackend().setItem(key, raw);
          return true;
        } catch {
          return false;
        }
      }
    };
  }

  function list(key) {
    return entry(key, raw => {
      const data = JSON.parse(raw);
      return Array.isArray(data) ? data : [];
    }, JSON.stringify);
  }

  function record(key) {
    return entry(key, raw => {
      const data = JSON.parse(raw);
      return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
    }, JSON.stringify);
  }

  return {
    theme: entry('gainly-theme', raw => raw, String),
    playNotes: entry('fretwise.playNotes.v1', raw => raw === 'true', String),
    routines: list('fretwise.practiceRoutines.v1'),
    exercises: list('fretwise.customExercises.v1'),
    folders: list('fretwise.exerciseFolders.v1'),
    patterns: list('gainly.strummingPatterns.v1'),
    skillSettings: record('gainly.skillGames.settings.v1'),
    bests: record('gainly.skillGames.best.v1'),
    scaleSettings: player => record('gainly.scaleSettings.v1.' + player)
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {createGainlyStorage};
} else {
  window.GainlyStorage = createGainlyStorage(() => window.localStorage);
}
