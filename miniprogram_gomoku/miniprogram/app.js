// app.js
App({
  onLaunch() {
    // 云开发初始化
    if (wx.cloud) {
      wx.cloud.init({ env: 'cloud1-d7g6sgd222be8630e', traceUser: true });
      this.cloudEnabled = true;
    } else {
      this.cloudEnabled = false;
    }
  },
  globalData: {
    mode: 'local' // local | online
  }
});
