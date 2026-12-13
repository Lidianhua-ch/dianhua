// pages/index/index.js
var app = getApp();

Page({
  data: {
    cloudEnabled: false
  },
  onShow() {
    this.setData({ cloudEnabled: !!app.cloudEnabled });
  },

  // 创建房间：调用云函数生成房间号，再进入对局页等待好友加入
  onCreateRoom() {
    if (!app.cloudEnabled) {
      wx.showModal({
        title: '联机未开通',
        content: '请先在云开发控制台开通环境并在 app.js 填写 env；或先使用本地双人同屏模式。',
        confirmText: '去本地对战',
        success: (res) => {
          if (res.confirm) this.onLocal();
        }
      });
      return;
    }
    wx.showLoading({ title: '创建中' });
    wx.cloud.callFunction({ name: 'createRoom' })
      .then((res) => {
        wx.hideLoading();
        var room = res.result;
        wx.navigateTo({
          url: '/pages/game/game?mode=online&roomId=' + room.roomId + '&role=host'
        });
      })
      .catch(() => {
        wx.hideLoading();
        wx.showToast({ title: '创建失败', icon: 'none' });
      });
  },

  // 加入房间：通过分享路径参数或手动输入房间号加入
  onJoinRoom() {
    if (!app.cloudEnabled) {
      wx.showToast({ title: '联机未开通，可先玩本地模式', icon: 'none' });
      return;
    }
    wx.showModal({
      title: '加入房间',
      editable: true,
      placeholderText: '请输入6位房间号',
      success: (res) => {
        if (!res.confirm) return;
        var roomId = (res.content || '').trim();
        if (roomId.length !== 6) {
          wx.showToast({ title: '房间号为6位', icon: 'none' });
          return;
        }
        wx.navigateTo({
          url: '/pages/game/game?mode=online&roomId=' + roomId + '&role=guest'
        });
      }
    });
  },

  // 本地双人同屏：开箱即用
  onLocal() {
    wx.navigateTo({ url: '/pages/game/game?mode=local' });
  },

  // 从分享卡片进入：带 roomId 直接加入
  onLoad(query) {
    if (query && query.roomId) {
      wx.navigateTo({
        url: '/pages/game/game?mode=online&roomId=' + query.roomId + '&role=guest'
      });
    }
  }
});
