/*
 * ช่วงทดสอบ: โพสต์อิทบัญชีผู้ใช้บนหน้า Login ของ TMS / WMS
 * ระบบเสร็จแล้วลบไฟล์นี้ และบรรทัด <script src="test-note.js"> กับ TMTTestNote(...) ในหน้านั้น
 * โหมด Firestore แสดงเฉพาะ Username — ห้ามใส่รหัสจริงลงหน้าเว็บ
 */
(function (global) {
  'use strict';
  var CSS =
    '#loginScreen{position:relative}' +
    '.test-note{position:absolute;right:4vw;top:50%;width:260px;transform:translateY(-50%) rotate(2deg);' +
    'background:linear-gradient(170deg,#FFF6A8,#FFE978);color:#3A3200;padding:26px 20px 18px;border-radius:3px;box-shadow:0 18px 34px rgba(0,0,0,.5);text-align:left}' +
    '.test-note::before{content:"";position:absolute;top:-11px;left:50%;width:100px;height:24px;transform:translateX(-50%) rotate(-3deg);background:rgba(255,255,255,.55)}' +
    '.test-note h3{margin:0 0 10px;font-size:15px}' +
    '.test-note table{width:100%;border-collapse:collapse;font-size:13px}' +
    '.test-note td{padding:5px 0;border:0;border-bottom:1px dashed rgba(58,50,0,.25);background:none}' +
    '.test-note td+td{text-align:right;font-weight:800;font-family:Consolas,monospace}' +
    '.test-note p{margin:10px 0 0;font-size:11px;line-height:1.5;color:#3A3200}' +
    '@media(max-width:1000px){#loginScreen:not(.hidden){flex-direction:column}' +
    '.test-note{position:relative;right:auto;top:auto;transform:rotate(1deg);margin-top:26px}}';

  // rows = [{ label, user, password }]  (ไม่ส่ง password = โหมด Firestore)
  global.TMTTestNote = function (rows, footer) {
    var screen = document.getElementById('loginScreen');
    if (!screen) return;
    var style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);
    var note = document.createElement('aside');
    note.className = 'test-note';
    note.innerHTML = '<h3>📌 บัญชีทดสอบ</h3><table>' + rows.map(function (r) {
      return '<tr><td>' + r.label + '</td><td>' + r.user + (r.password ? ' / ' + r.password : '') + '</td></tr>';
    }).join('') + '</table><p>' + footer + '</p>';
    screen.appendChild(note);
  };
})(window);
