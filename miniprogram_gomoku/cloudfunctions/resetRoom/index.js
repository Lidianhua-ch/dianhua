// cloudfunctions/resetRoom/index.js
// 重置房间：清空 history、恢复 playing，用于"再来一局"
const cloud = require('wx-server-sdk');
cloud.init();
const db = cloud.database();

exports.main = async (event) => {
  const { roomId } = event;
  const openid = cloud.getWXContext().OPENID;
  const res = await db.collection('rooms').where({ roomId: roomId }).get();
  if (res.data.length === 0) return { ok: false, msg: '房间不存在' };
  const room = res.data[0];
  // 仅房主可发起重置（房主执黑）
  if (room.hostOpenid !== openid) return { ok: false, msg: '只有房主能重置房间' };
  await db.collection('rooms').doc(room._id).update({
    data: {
      history: [],
      turn: 1,
      state: 'playing',
      winLine: null,
      updatedAt: db.serverDate()
    }
  });
  return { ok: true };
};
