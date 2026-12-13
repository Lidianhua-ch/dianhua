// app.js
App({
  onLaunch() {
    // 云开发初始化（在 project.config.json 中填写自己的 env 后启用）
    // if (wx.cloud) {
    //   wx.cloud.init({ env: 'your-env-id', traceUser: true });
    //   this.cloudEnabled = true;
    // } else {
    //   this.cloudEnabled = false;
    // }
    this.cloudEnabled = false; // 默认关闭联机，先保证本地同屏可运行
  },
  globalData: {
    mode: 'local' // local | online
  }
});
