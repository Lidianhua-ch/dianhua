// cloudfunctions/createRoom/index.js
// 创建房间：生成6位房间号，写入 rooms 集合，房主执黑
const cloud = require('wx-server-sdk');
cloud.init();
const db = cloud.database();

function genRoomId() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

exports.main = async () => {
  const roomId = genRoomId();
  const openid = cloud.getWXContext().OPENID;
  const room = {
    roomId: roomId,
    hostOpenid: openid,
    guestOpenid: null,
    turn: 1,                 // 当前轮到谁落子（1黑/2白）
    history: [],             // [{r,c,player}]
    state: 'playing',
    winLine: null,
    updatedAt: db.serverDate()
  };
  await db.collection('rooms').add({ data: room });
  return { roomId: roomId, role: 'host' };
};
