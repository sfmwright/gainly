# Local storage

Gainly runs from index.html without a server. The page loads assets/storage.js before the theme and feature scripts. Only the adapter accesses browser storage. There is no account, remote database or background upload.

## Using the adapter

Each entry exposes synchronous `load()` and `save(value)` methods. For example, to persist a new routine and handle a failed write:

```js
const routines = GainlyStorage.routines.load();
const updated = [...routines, newRoutine];
if (GainlyStorage.routines.save(updated)) {
  renderRoutines(updated);
} else {
  showSaveError();
}
```

The calls to render and show errors illustrate responsibilities of the caller. A failed save returns false. Keep the draft available for retry and avoid treating it as persisted. A preference can still take effect for the session if persistence fails.

| Entry | Stored value | Missing or unreadable value |
| --- | --- | --- |
| theme | Plain text | null, so the theme script can use the system preference |
| playNotes | Text true or false | false |
| exercises, folders, routines, patterns | JSON array | Fresh empty array |
| bests | JSON object | Fresh empty object |
| scaleSettings(player) | JSON object per Scale, Pent or Mode | Fresh empty object |

All existing keys are defined in assets/storage.js. Keep their original spelling and case, including the fretwise prefix. Features validate individual fields after loading. Invalid JSON or a mismatched container type returns the default without writing back. Reading a default does not guarantee the original data was empty. Browser storage remains scoped to the browser profile and origin. Opening a different file path or moving to a hosted site may expose a different storage area.

## Testing and future synchronisation

Pass a function returning a synchronous backend to `createGainlyStorage`. The backend provides `getItem(key)` returning a string or null, and `setItem(key, value)` throwing on failure. Tests use an in-memory backend. The default provider resolves localStorage on each operation because even reading the property can fail.

For future cloud synchronisation, retain the local read path. A backend wrapper can record successful writes for an asynchronous sync process. Do not pass a promise-based database client directly to this interface. Account isolation, conflict handling and durable retry would need to be designed before enabling remote writes. Never upload a fallback value solely because a read failed.
