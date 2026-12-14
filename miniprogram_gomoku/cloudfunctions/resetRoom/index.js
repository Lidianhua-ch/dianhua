// cloudfunctions/resetRoom/index.js
// 再来一局：房主发出邀请 / 对方同意 / 双方确认后重置
const cloud = require('wx-server-sdk');
cloud.init();
const db = cloud.database();

exports.main = async (event) => {
  const { roomId, action } = event; // action: 'request' | 'accept'
  const openid = cloud.getWXContext().OPENID;
  const res = await db.collection('rooms').where({ roomId: roomId }).get();
  if (res.data.length === 0) return { ok: false, msg: '房间不存在' };
  const room = res.data[0];

  if (action === 'request') {
    // 房主发出邀请
    if (room.hostOpenid !== openid) return { ok: false, msg: '只有房主能发起邀请' };
    await db.collection('rooms').doc(room._id).update({
      data: { rematchRequest: true, rematchAccept: false, updatedAt: db.serverDate() }
    });
    return { ok: true };
  }

  if (action === 'accept') {
    // 对方同意
    if (!room.guestOpenid) return { ok: false, msg: '对方尚未加入' };
    await db.collection('rooms').doc(room._id).update({
      data: { rematchAccept: true, updatedAt: db.serverDate() }
    });
    // 如果双方都确认了，自动重置棋盘
    if (room.rematchRequest) {
      await db.collection('rooms').doc(room._id).update({
        data: {
          history: [],
          turn: 1,
          state: 'playing',
          winLine: null,
          rematchRequest: false,
          rematchAccept: false,
          updatedAt: db.serverDate()
        }
      });
    }
    return { ok: true };
  }

  return { ok: false, msg: '未知操作' };
};
