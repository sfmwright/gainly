// Decorate a freshly drawn six-string table without replacing its note elements.
function styleFretboardTable(table) {
  const header = table.rows[0];
  table.createTHead().append(header);
  const neck = table.tBodies[0];
  neck.classList.add('rosewood-neck');

  // Reserve 6% for string names and 4% for open strings, as in the skill games.
  const frets = header.cells.length - 2;
  for (let fret = 1; fret <= frets; fret++) {
    const width = 90 / frets + ((frets + 1) / 2 - fret) * 0.055;
    header.cells[fret + 1].style.width = width + '%';
  }
  for (const [index, row] of Array.from(neck.rows).entries()) {
    row.classList.add('neck-string');
    row.cells[1].classList.add('neck-nut');
    for (let fret = 1; fret <= frets; fret++) {
      const cell = row.cells[fret + 1];
      cell.classList.add('neck-fret');
      const octave = fret % 12 === 0;
      if (octave ? index === 1 || index === 3 : index === 2 && [3,5,7,9].includes(fret % 12)) {
        const dot = document.createElement('span');
        dot.className = 'neck-inlay';
        dot.setAttribute('aria-hidden', 'true');
        cell.prepend(dot);
      }
    }
  }
}
