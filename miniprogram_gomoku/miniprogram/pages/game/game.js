// pages/game/game.js
var g = require('../../utils/gomoku.js');

Page({
  data: {
    mode: 'local',          // local | online
    roomId: '',
    current: g.BLACK,
    statusText: '黑方回合，请落子',
    scoreBlack: 0,
    scoreWhite: 0,
    showModal: false,
    modalTitle: '',
    modalDesc: '',
    winPlayer: 0,
    timeLeft: 30,           // 当前玩家剩余秒数
    TIME_LIMIT: 30          // 每方限时
  },

  onLoad(query) {
    this.state = g.initialState();
    this.geometry = { padding: 0, cell: 0, px: 0, py: 0 };
    var mode = query.mode || 'local';
    var roomId = query.roomId || '';
    var role = query.role || 'host'; // host | guest
    this.setData({ mode: mode, roomId: roomId, role: role });
    this._setupCanvas();

    if (mode === 'online') {
      if (role === 'guest') {
        // 好友加入：调用 joinRoom 云函数
        this.setData({ statusText: '正在加入房间…', timeLeft: this.data.TIME_LIMIT });
        this._joinRoom(roomId);
      } else {
        // 房主：等待好友加入
        this.setData({ statusText: '等待好友加入…（房间号 ' + roomId + '）', timeLeft: this.data.TIME_LIMIT });
        this._watchRoom(roomId);
      }
    } else {
      this._startTimer();
    }
  },

  /* ---------- 联机：好友加入房间 ---------- */
  _joinRoom(roomId) {
    var self = this;
    wx.cloud.callFunction({
      name: 'joinRoom',
      data: { roomId: roomId }
    }).then(function (res) {
      if (!res.result || !res.result.ok) {
        wx.showModal({
          title: '加入失败',
          content: (res.result && res.result.msg) || '房间不存在或已满',
          showCancel: false,
          confirmText: '返回',
          success: function () { wx.navigateBack(); }
        });
        return;
      }
      // 加入成功，开始对局
      self._guestJoined = true;
      self.setData({ statusText: '对局开始，请落子' });
      self._startTimer();
      // 启动轮询同步房主落子
      self._pollRoomState(roomId);
    }).catch(function () {
      wx.showToast({ title: '加入失败', icon: 'none' });
    });
  },

  onUnload() {
    this._stopTimer();
    if (this._roomWatch) { this._roomWatch.close(); this._roomWatch = null; }
    if (this._pollTimer) { clearInterval(this._pollTimer); this._pollTimer = null; }
    if (this._stateTimer) { clearInterval(this._stateTimer); this._stateTimer = null; }
  },

  /* ---------- 联机：房主等待好友加入（通过 getRoomState 查询） ---------- */
  _watchRoom(roomId) {
    var self = this;
    self._pollTimer = setInterval(function () {
      wx.cloud.callFunction({
        name: 'getRoomState',
        data: { roomId: roomId }
      }).then(function (res) {
        if (res.result && res.result.ok && res.result.room && res.result.room.guestOpenid) {
          clearInterval(self._pollTimer);
          self._pollTimer = null;
          self._guestJoined = true;
          self.setData({ statusText: '对局开始，请落子' });
          self._startTimer();
          self._pollRoomState(roomId);
        }
      }).catch(function () {});
    }, 2000);
  },

  /* ---------- 联机：轮询同步双方落子（通过 getRoomState 读取） ---------- */
  _pollRoomState(roomId) {
    var self = this;
    if (self._stateTimer) clearInterval(self._stateTimer);
    self._stateTimer = setInterval(function () {
      wx.cloud.callFunction({
        name: 'getRoomState',
        data: { roomId: roomId }
      }).then(function (res) {
        if (!res.result || !res.result.ok || !res.result.room) return;
        var room = res.result.room;
        var history = room.history || [];

        // 检测到再来一局邀请：非房主显示询问弹窗
        if (room.rematchRequest && self.data.role !== 'host' && !self._rematchPromptShown) {
          self._rematchPromptShown = true;
          wx.showModal({
            title: '再来一局',
            content: '对方邀请你再来一局，是否同意？',
            confirmText: '同意',
            cancelText: '拒绝',
            success: function (m) {
              if (m.confirm) {
                wx.cloud.callFunction({
                  name: 'resetRoom',
                  data: { roomId: roomId, action: 'accept' }
                }).catch(function () {});
              }
            }
          });
        }

        // 检测到双方已确认（history 被云端清空）：自动重置本地
        if (history.length === 0 && self.state.history.length > 0) {
          self.state = g.initialState();
          self.setData({ showModal: false });
          self._rematchPromptShown = false;
          self._syncUI();
          self._draw();
          self._startTimer();
          return;
        }

        // 正常同步：补齐新增落子
        if (history.length > self.state.history.length) {
          for (var i = self.state.history.length; i < history.length; i++) {
            var move = history[i];
            var next = g.applyMove(self.state, move.r, move.c, move.player);
            if (next) self.state = next;
          }
          self._syncUI();
          self._draw();
        }
      }).catch(function () {});
    }, 1500);
  },

  /* ---------- 每方计时 ---------- */
  _startTimer() {
    var self = this;
    this._stopTimer();
    this.setData({ timeLeft: this.data.TIME_LIMIT });
    this._timer = setInterval(function () {
      if (self.state.state !== 'playing') return;
      var left = self.data.timeLeft - 1;
      if (left <= 0) {
        // 超时判负：当前玩家超时，对方获胜
        self.setData({ timeLeft: 0 });
        self._stopTimer();
        var loser = self.state.current;
        self.state.state = (loser === g.BLACK) ? 'whitewin' : 'blackwin';
        self._syncUI();
      } else {
        self.setData({ timeLeft: left });
      }
    }, 1000);
  },

  _stopTimer() {
    if (this._timer) { clearInterval(this._timer); this._timer = null; }
  },

  /* ---------- Canvas 绘制（type="2d" 新接口） ---------- */
  _setupCanvas() {
    var query = wx.createSelectorQuery();
    query.select('#board').fields({ node: true, size: true }).exec((res) => {
      var info = res[0];
      if (!info || !info.node) return;
      var canvas = info.node;
      var ctx = canvas.getContext('2d');
      var dpr = wx.getWindowInfo().pixelRatio;

      // WXSS 已给 #board 固定正方形尺寸，直接读取其实际 CSS 像素宽度
      var cssSize = Math.floor(info.width);
      if (!cssSize || cssSize < 50) cssSize = 300; // 兜底

      // 只设置位图分辨率（物理像素），显示尺寸完全由 WXSS 控制
      canvas.width = cssSize * dpr;
      canvas.height = cssSize * dpr;
      ctx.scale(dpr, dpr);

      this.canvas = canvas;
      this.ctx = ctx;
      this.cssSize = cssSize;

      // 几何参数：绘制与命中共用同一套（单源）
      this.geometry.padding = cssSize / (g.SIZE + 1);
      this.geometry.cell = (cssSize - 2 * this.geometry.padding) / (g.SIZE - 1);
      this.geometry.px = this.geometry.padding;
      this.geometry.py = this.geometry.padding;

      this._draw();
    });
  },

  _draw() {
    if (!this.ctx) return;
    var ctx = this.ctx;
    var S = this.cssSize;
    var line = this.geometry.cell;
    var px = this.geometry.px;
    var py = this.geometry.py;
    var board = this.state.board;

    ctx.clearRect(0, 0, S, S);

    // 网格线
    ctx.strokeStyle = '#5c4326';
    ctx.lineWidth = 1;
    for (var i = 0; i < g.SIZE; i++) {
      var p = px + i * line;
      ctx.beginPath(); ctx.moveTo(px, p); ctx.lineTo(px + (g.SIZE - 1) * line, p); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(p, py); ctx.lineTo(p, py + (g.SIZE - 1) * line); ctx.stroke();
    }

    // 星位
    var stars = [[3,3],[3,11],[11,3],[11,11],[7,7]];
    ctx.fillStyle = '#3a2a14';
    for (i = 0; i < stars.length; i++) {
      ctx.beginPath();
      ctx.arc(px + stars[i][1] * line, py + stars[i][0] * line, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // 棋子
    var radius = line * 0.42;
    for (var r = 0; r < g.SIZE; r++) {
      for (var c = 0; c < g.SIZE; c++) {
        var v = board[r][c];
        if (v === g.EMPTY) continue;
        this._drawStone(r, c, v, radius);
      }
    }

    // 最后一手红圈
    if (this.state.history.length > 0) {
      var last = this.state.history[this.state.history.length - 1];
      ctx.strokeStyle = '#b03a2e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px + last.c * line, py + last.r * line, radius * 0.45, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 获胜连线高亮
    if (this.state.winLine) {
      ctx.strokeStyle = '#b03a2e';
      ctx.lineWidth = 3;
      for (i = 0; i < this.state.winLine.length; i++) {
        var cell = this.state.winLine[i];
        ctx.beginPath();
        ctx.arc(px + cell.c * line, py + cell.r * line, radius + 2, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  },

  _drawStone(r, c, player, radius) {
    var ctx = this.ctx;
    var x = this.geometry.px + c * this.geometry.cell;
    var y = this.geometry.py + r * this.geometry.cell;
    var grad = ctx.createRadialGradient(x - radius*0.35, y - radius*0.35, radius*0.1, x, y, radius);
    if (player === g.BLACK) { grad.addColorStop(0, '#666'); grad.addColorStop(1, '#000'); }
    else { grad.addColorStop(0, '#fff'); grad.addColorStop(1, '#d8d8d8'); }
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
    if (player === g.WHITE) { ctx.strokeStyle = '#bbb'; ctx.lineWidth = 1; ctx.stroke(); }
  },

  /* ---------- 交互：点击落子 ---------- */
  onBoardTap(e) {
    if (this.state.state !== 'playing') return; // 结束后禁止落子
    // 联机模式：好友未加入前禁止落子
    if (this.data.mode === 'online' && !this._guestJoined) {
      wx.showToast({ title: '等待好友加入后才能落子', icon: 'none' });
      return;
    }
    // 联机模式：房主只能下黑(1)，好友只能下白(2)；非自己回合静默忽略点击
    if (this.data.mode === 'online') {
      var myPlayer = this.data.role === 'host' ? g.BLACK : g.WHITE;
      if (this.state.current !== myPlayer) {
        return; // 现在是对方回合，静默拦截，不弹提示
      }
    }
    var touch = e.touches[0];
    var px = touch.x; // canvas 坐标系（type=2d 时为相对画布）
    var py = touch.y;

    var c = Math.round((px - this.geometry.px) / this.geometry.cell);
    var r = Math.round((py - this.geometry.py) / this.geometry.cell);
    if (r < 0 || r >= g.SIZE || c < 0 || c >= g.SIZE) return;

    if (!g.canPlace(this.state.board, r, c)) {
      wx.showToast({ title: '此处已有棋子', icon: 'none' });
      return;
    }

    var next = g.applyMove(this.state, r, c, this.state.current);
    if (!next) return;
    this.state = next;

    this._syncUI();
    this._draw();
    this._syncOnline(r, c);
    // 换回合，重置计时器（若对局仍在进行）
    if (this.state.state === 'playing') this._startTimer();
    else this._stopTimer();
  },

  /* ---------- UI 状态同步 ---------- */
  _syncUI() {
    var s = this.state.state;
    var statusText;
    if (s === 'playing') {
      statusText = this.state.current === g.BLACK ? '黑方回合，请落子' : '白方回合，请落子';
    } else if (s === 'blackwin') {
      statusText = '黑方获胜！';
    } else if (s === 'whitewin') {
      statusText = '白方获胜！';
    } else {
      statusText = '平局，棋盘已满';
    }

    var data = { current: this.state.current, statusText: statusText, showModal: false };

    if (s === 'blackwin' || s === 'whitewin') {
      var winPlayer = s === 'blackwin' ? g.BLACK : g.WHITE;
      if (winPlayer === g.BLACK) this.setData({ scoreBlack: this.data.scoreBlack + 1 });
      else this.setData({ scoreWhite: this.data.scoreWhite + 1 });
      data.winPlayer = winPlayer;
      data.modalTitle = (winPlayer === g.BLACK ? '黑方' : '白方') + '获胜';
      data.modalDesc = '恭喜连成五子';
      data.showModal = true;
    } else if (s === 'draw') {
      data.winPlayer = 0;
      data.modalTitle = '平局';
      data.modalDesc = '棋盘已满，不分胜负';
      data.showModal = true;
    }

    this.setData(data);
  },

  /* ---------- 悔棋 / 重开 ---------- */
  onUndo() {
    var next = g.undoMove(this.state);
    if (!next) { wx.showToast({ title: '没有可悔的棋', icon: 'none' }); return; }
    this.state = next;
    this.setData({ showModal: false });
    this._syncUI();
    // 弹窗曾隐藏 canvas，重开/悔棋后需重新挂载并初始化 canvas
    var self = this;
    setTimeout(function () { self._setupCanvas(); }, 50);
  },

  onRestart() {
    // 本地模式：直接重置
    if (this.data.mode !== 'online') {
      this.state = g.initialState();
      this.setData({ showModal: false });
      this._syncUI();
      this._startTimer();
      var self = this;
      setTimeout(function () { self._setupCanvas(); }, 50);
      return;
    }

    // 联机模式：房主发出来一局邀请
    wx.cloud.callFunction({
      name: 'resetRoom',
      data: { roomId: this.data.roomId, action: 'request' }
    }).then(() => {
      this.setData({ showModal: false });
      wx.showToast({ title: '已邀请对方再来一局', icon: 'none' });
    }).catch(() => {
      wx.showToast({ title: '邀请失败', icon: 'none' });
    });
  },

  // 对方同意再来一局
  onAcceptRematch() {
    wx.cloud.callFunction({
      name: 'resetRoom',
      data: { roomId: this.data.roomId, action: 'accept' }
    }).catch(() => {});
  },

  /* ---------- 联机同步（云开发） ---------- */
  _syncOnline(r, c) {
    if (this.data.mode !== 'online') return;
    // 将落子写入房间，另一方通过 watch 监听变更后调用 _applyRemoteMove
    wx.cloud.callFunction({
      name: 'move',
      data: { roomId: this.data.roomId, r: r, c: c, player: this.state.current === g.BLACK ? 2 : 1 }
    }).catch(() => {});
  },

  // 供联机监听回调：应用远端落子
  applyRemoteMove(r, c, player) {
    var next = g.applyMove(this.state, r, c, player);
    if (!next) return;
    this.state = next;
    this._syncUI();
    this._draw();
  },

  /* ---------- 邀请好友：复制房间号 ---------- */
  onInvite() {
    if (this.data.mode !== 'online' || !this.data.roomId) {
      wx.showToast({ title: '当前不在联机对局中', icon: 'none' });
      return;
    }
    var text = '来和我下一盘五子棋！房间号：' + this.data.roomId + '，打开小程序点"加入房间"输入即可。';
    wx.setClipboardData({
      data: text,
      success: () => {
        wx.showModal({
          title: '邀请已复制',
          content: '房间号 ' + this.data.roomId + ' 已复制到剪贴板，去微信粘贴发给好友即可。好友打开本小程序点"加入房间"输入该房间号。',
          showCancel: false,
          confirmText: '知道了'
        });
      }
    });
  },

  /* ---------- 分享（认证通过后自动可用） ---------- */
  onShareAppMessage() {
    return {
      title: '来和我下一盘五子棋（中国风）',
      path: '/pages/index/index?roomId=' + this.data.roomId
    };
  }
});
