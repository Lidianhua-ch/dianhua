// cloudfunctions/getRoomState/index.js
// 查询房间状态（只读）：房主/好友轮询用，不修改任何数据
const cloud = require('wx-server-sdk');
cloud.init();
const db = cloud.database();

exports.main = async (event) => {
  const { roomId } = event;
  const res = await db.collection('rooms').where({ roomId: roomId }).get();
  if (res.data.length === 0) {
    return { ok: false, msg: '房间不存在' };
  }
  const room = res.data[0];
  const openid = cloud.getWXContext().OPENID;
  let role = 'guest';
  if (room.hostOpenid === openid) role = 'host';
  return {
    ok: true,
    role: role,
    room: {
      roomId: room.roomId,
      hostOpenid: room.hostOpenid,
      guestOpenid: room.guestOpenid,
      turn: room.turn,
      history: room.history || [],
      state: room.state,
      winLine: room.winLine
    }
  };
};
