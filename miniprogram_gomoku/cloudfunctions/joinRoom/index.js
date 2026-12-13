// cloudfunctions/joinRoom/index.js
// 加入房间：将当前用户设为 guest（白方），返回房间状态
const cloud = require('wx-server-sdk');
cloud.init();
const db = cloud.database();

exports.main = async (event) => {
  const { roomId } = event;
  const openid = cloud.getWXContext().OPENID;
  const res = await db.collection('rooms').where({ roomId: roomId }).get();
  if (res.data.length === 0) {
    return { ok: false, msg: '房间不存在' };
  }
  const room = res.data[0];
  if (room.guestOpenid && room.guestOpenid !== openid) {
    return { ok: false, msg: '房间已满' };
  }
  if (room.hostOpenid === openid) {
    return { ok: true, role: 'host', room: room };
  }
  await db.collection('rooms').doc(room._id).update({
    data: { guestOpenid: openid, updatedAt: db.serverDate() }
  });
  return { ok: true, role: 'guest', room: { ...room, guestOpenid: openid } };
};
