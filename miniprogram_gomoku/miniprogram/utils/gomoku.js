// utils/gomoku.js
// 五子棋核心逻辑：棋盘初始化、落子校验、五连判定、悔棋、状态管理
// 纯函数实现，便于单元测试与本地/联机两种模式复用。

var SIZE = 15;
var EMPTY = 0;
var BLACK = 1;
var WHITE = 2;

function createBoard() {
  var board = [];
  for (var r = 0; r < SIZE; r++) {
    var row = [];
    for (var c = 0; c < SIZE; c++) row.push(EMPTY);
    board.push(row);
  }
  return board;
}

// 落子是否合法：在棋盘范围内且该点为空
function canPlace(board, r, c) {
  if (r < 0 || r >= SIZE || c < 0 || c >= SIZE) return false;
  return board[r][c] === EMPTY;
}

// 以最后一手为中心做四方向五连检测，返回五连坐标数组或 null
function checkWin(board, r, c, player) {
  var dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
  for (var d = 0; d < dirs.length; d++) {
    var dr = dirs[d][0];
    var dc = dirs[d][1];
    var cells = [{ r: r, c: c }];

    var i = 1;
    while (true) {
      var nr = r + dr * i;
      var nc = c + dc * i;
      if (nr < 0 || nr >= SIZE || nc < 0 || nc >= SIZE) break;
      if (board[nr][nc] !== player) break;
      cells.push({ r: nr, c: nc });
      i++;
    }
    i = 1;
    while (true) {
      var rr = r - dr * i;
      var rc2 = c - dc * i;
      if (rr < 0 || rr >= SIZE || rc2 < 0 || rc2 >= SIZE) break;
      if (board[rr][rc2] !== player) break;
      cells.push({ r: rr, c: rc2 });
      i++;
    }

    if (cells.length >= 5) return cells;
  }
  return null;
}

// 一步落子后的派生状态对象（纯函数，本地/联机共用）
// 返回 { board, history, current, state, winLine }
function applyMove(prev, r, c, player) {
  if (prev.state !== 'playing') return null;   // 对局结束后禁止继续落子
  if (!canPlace(prev.board, r, c)) return null; // 非法落子
  var board = prev.board.map(function (row) { return row.slice(); });
  board[r][c] = player;
  var history = prev.history.concat([{ r: r, c: c, player: player }]);

  var winLine = checkWin(board, r, c, player);
  var state;
  if (winLine) {
    state = (player === BLACK) ? 'blackwin' : 'whitewin';
  } else if (history.length === SIZE * SIZE) {
    state = 'draw';
  } else {
    state = 'playing';
  }

  return {
    board: board,
    history: history,
    current: (player === BLACK) ? WHITE : BLACK,
    state: state,
    winLine: winLine
  };
}

// 悔棋：撤销最后一手，返回新的状态对象
function undoMove(prev) {
  if (prev.history.length === 0) return null;
  var history = prev.history.slice(0, prev.history.length - 1);
  var last = prev.history[prev.history.length - 1];
  var board = prev.board.map(function (row) { return row.slice(); });
  board[last.r][last.c] = EMPTY;
  return {
    board: board,
    history: history,
    current: last.player, // 回合回到上一步的落子方
    state: 'playing',
    winLine: null
  };
}

function initialState() {
  return {
    board: createBoard(),
    history: [],
    current: BLACK,
    state: 'playing',
    winLine: null
  };
}

module.exports = {
  SIZE: SIZE,
  EMPTY: EMPTY,
  BLACK: BLACK,
  WHITE: WHITE,
  createBoard: createBoard,
  canPlace: canPlace,
  checkWin: checkWin,
  applyMove: applyMove,
  undoMove: undoMove,
  initialState: initialState
};
