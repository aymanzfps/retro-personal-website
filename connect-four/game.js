// Browser version of my Java project "Project 1 -- ConnectFour".
// The board has the same layout: row 0 holds the column numbers,
// rows 1 to 6 hold ".", "X" or "O", and pieces land from row 6 upwards.
{
  const $ = (id) => document.getElementById(id);

  function initializeBoard() {
    const board = [['1', '2', '3', '4', '5', '6', '7']];
    for (let row = 1; row < 7; row++) board.push(Array(7).fill('.'));
    return board;
  }

  // Puts the piece in the lowest empty row. Returns that row, or 0 for an invalid column.
  function addBoard(choice, board, team) {
    if (choice < 1 || choice > 7) return 0;
    for (let row = 6; row >= 1; row--) {
      if (board[row][choice - 1] === '.') {
        board[row][choice - 1] = team;
        return row;
      }
    }
    return 0;
  }

  // Each check returns the winning squares as [row, col], or an empty list.
  function findFour(board, rows, lastCol, down, right) {
    const found = [];
    for (let row = rows[0]; row <= rows[1]; row++) {
      for (let col = 0; col <= lastCol; col++) {
        const four = [0, 1, 2, 3].map((i) => [row + i * down, col + i * right]);
        const team = board[row][col];
        if (team !== '.' && four.every(([r, c]) => board[r][c] === team)) found.push(...four);
      }
    }
    return found;
  }
  const checkHz = (board) => findFour(board, [1, 6], 3, 0, 1);
  const checkVt = (board) => findFour(board, [1, 3], 6, 1, 0);
  const checkDiag = (board) => [...findFour(board, [1, 3], 3, 1, 1), ...findFour(board, [4, 6], 3, -1, 1)];
  const checkWinner = (board) => [...checkHz(board), ...checkVt(board), ...checkDiag(board)];

  // The whole game follows from the columns played so far, so undo just drops the last one.
  let moves = [];
  let wins = [0, 0];
  let board, winning;

  function replay() {
    board = initializeBoard();
    moves.forEach((choice, turn) => addBoard(choice, board, turn % 2 ? 'O' : 'X'));
    winning = checkWinner(board);
  }

  const cols = initializeBoard()[0].map((n) => {
    const b = document.createElement('button');
    b.className = 'col';
    b.innerHTML = `<i class="ghost"></i><b>${n}</b>`;
    b.onclick = () => play(Number(n));
    $('board').append(b);
    return b;
  });

  function say(text, end) {
    $('status').textContent = text;
    $('status').classList.toggle('end', !!end);
  }

  function show(dropped) {
    const turn = moves.length;
    const won = winning.length > 0;
    const over = won || turn === 42;
    const next = turn % 2;
    $('board').classList.toggle('over', won);
    cols.forEach((b, col) => {
      b.querySelectorAll('.piece').forEach((p) => p.remove());
      const held = [];
      for (let row = 6; row >= 1; row--) {
        const team = board[row][col];
        if (team === '.') continue;
        held.push(team);
        const p = document.createElement('i');
        p.className = 'piece ' + team;
        if (winning.some(([r, c]) => r === row && c === col)) p.classList.add('won');
        else if (dropped && dropped[0] === row && dropped[1] === col) p.classList.add('drop');
        p.style.setProperty('--row', row);
        b.append(p);
      }
      b.querySelector('.ghost').className = 'ghost ' + (next ? 'O' : 'X');
      b.disabled = over;
      b.setAttribute('aria-label', `Column ${col + 1}, ` + (held.length ? 'from the bottom: ' + held.join(', ') : 'empty'));
    });
    $('p1').classList.toggle('turn', won ? next === 1 : !over && next === 0);
    $('p2').classList.toggle('turn', won ? next === 0 : !over && next === 1);
    $('wins1').textContent = wins[0];
    $('wins2').textContent = wins[1];
    $('undo').disabled = turn === 0;
    $('reset').disabled = !wins[0] && !wins[1];
    if (won) say(`Player ${next ? 1 : 2} wins!`, true);
    else if (over) say('The game ends in a draw!', true);
    else say(`Player ${next + 1}, choose a column`);
    try { sessionStorage.setItem('connect-four', JSON.stringify({ moves, wins })); } catch {}
  }

  function play(choice) {
    if (winning.length || moves.length === 42) return;
    const player = moves.length % 2;
    const row = addBoard(choice, board, player ? 'O' : 'X');
    if (!row) {
      say(`Column ${choice} is full. Player ${player + 1}, choose another`);
      const b = cols[choice - 1];
      b.classList.remove('shake');
      void b.offsetWidth;
      b.classList.add('shake');
      return;
    }
    moves.push(choice);
    winning = checkWinner(board);
    if (winning.length) wins[player] += 1;
    show([row, choice - 1]);
    if (winning.length || moves.length === 42) $('new').focus({ preventScroll: true });
  }

  $('undo').onclick = () => {
    if (winning.length) {
      // The count is already 0 if the wins were reset after this game ended
      const player = (moves.length - 1) % 2;
      wins[player] = Math.max(0, wins[player] - 1);
    }
    moves.pop();
    replay();
    show();
  };
  // Clears the score only. The game on the board carries on.
  $('reset').onclick = () => { wins = [0, 0]; show(); };
  $('new').onclick = () => { moves = []; replay(); show(); };

  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (e.key >= '1' && e.key <= '7' && e.key.length === 1) play(Number(e.key));
    const at = cols.indexOf(document.activeElement);
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (at >= 0 && step) cols[(at + step + 7) % 7].focus();
  });

  // A reload in the same tab picks the game up again.
  try {
    const saved = JSON.parse(sessionStorage.getItem('connect-four'));
    if (saved) ({ moves, wins } = saved);
  } catch {}
  replay();
  show();
}
