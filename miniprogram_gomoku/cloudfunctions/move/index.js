// cloudfunctions/move/index.js
// 落子同步：校验回合、写入 history、判断胜负，另一方通过 watch 监听 rooms 集合获取最新状态
const cloud = require('wx-server-sdk');
cloud.init();
const db = cloud.database();

const SIZE = 15;

function checkWin(history, r, c, player) {
  const board = Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
  history.forEach((m) => { board[m.r][m.c] = m.player; });
  board[r][c] = player;
  const dirs = [[0,1],[1,0],[1,1],[1,-1]];
  for (const [dr, dc] of dirs) {
    let count = 1;
    for (let s = 1; s < 5; s++) {
      const nr = r + dr*s, nc = c + dc*s;
      if (nr<0||nr>=SIZE||nc<0||nc>=SIZE||board[nr][nc]!==player) break;
      count++;
    }
    for (let s = 1; s < 5; s++) {
      const nr = r - dr*s, nc = c - dc*s;
      if (nr<0||nr>=SIZE||nc<0||nc>=SIZE||board[nr][nc]!==player) break;
      count++;
    }
    if (count >= 5) return true;
  }
  return false;
}

exports.main = async (event) => {
  const { roomId, r, c, player } = event;
  const openid = cloud.getWXContext().OPENID;
  const res = await db.collection('rooms').where({ roomId: roomId }).get();
  if (res.data.length === 0) return { ok: false, msg: '房间不存在' };
  const room = res.data[0];

  // 权限与回合校验：房主执黑(1)，客队执白(2)
  const isHost = room.hostOpenid === openid;
  const expectedPlayer = isHost ? 1 : 2;
  if (player !== expectedPlayer) return { ok: false, msg: '不是你的回合' };
  if (room.state !== 'playing') return { ok: false, msg: '对局已结束' };

  // 落子点是否已被占用
  if (room.history.some((m) => m.r === r && m.c === c)) {
    return { ok: false, msg: '此处已有棋子' };
  }

  const history = room.history.concat([{ r, c, player }]);
  const win = checkWin(room.history, r, c, player);
  const state = win ? (player === 1 ? 'blackwin' : 'whitewin')
    : (history.length === SIZE*SIZE ? 'draw' : 'playing');

  await db.collection('rooms').doc(room._id).update({
    data: {
      history: history,
      turn: player === 1 ? 2 : 1,
      state: state,
      updatedAt: db.serverDate()
    }
  });
  return { ok: true, state: state, history: history };
};
