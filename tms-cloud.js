/*
 * TMS / WMS ในโหมด Firestore (ข้อมูลกลาง) — โหมด Demo ไม่ใช้ไฟล์นี้ (ยังส่งกันผ่าน tms-interface.js / wms-interface.js)
 *
 * ไม่ต้องส่ง "ข้อความ" ข้ามระบบ เพราะทุกระบบอ่านฐานเดียวกัน:
 *   TMS อ่าน pickingSlips + salesOrders (ของ V2) และเป็นผู้เขียน shipments เพียงผู้เดียว
 *   WMS อ่าน shipments + pickingSlips + salesOrders (อ่านอย่างเดียว)
 * สถานะ "รอจัดรถ / จัดรถแล้ว" คำนวณจาก shipments ไม่เก็บซ้ำในใบ
 * ต้องโหลดหลัง data-store.js, tms-interface.js และ wms-interface.js
 */
(function (global) {
  'use strict';
  var S = global.TMTStore;

  function stamp(ps) { return ps.createdAt || ''; }
  function psMap() { var m = {}; S.pickingSlips.list().forEach(function (p) { m[p.psNo] = p; }); return m; }
  // เทียบเวลาสร้างด้วย: ถ้า Service ลบใบแล้วออกใบใหม่ได้เลขเดิม ใบใหม่ต้องไม่ถูกนับว่าอยู่ใน Shipment เก่า
  function valid(ship, psNo, map) {
    var p = map[psNo];
    return !!p && (!ship.psAt || !(psNo in ship.psAt) || ship.psAt[psNo] === stamp(p));
  }

  // Shipment เฉพาะใบที่ยังมีอยู่จริงใน V2
  function ships() {
    var map = psMap();
    return S.shipments.list().map(function (s) {
      s.psNos = (s.psNos || []).filter(function (n) { return valid(s, n, map); });
      return s;
    }).filter(function (s) { return s.psNos.length; });
  }

  // ใบที่เคยอยู่ใน Shipment แต่ถูกลบจาก V2 แล้ว
  function lost() {
    var map = psMap(), out = [];
    S.shipments.list().forEach(function (s) {
      (s.psNos || []).forEach(function (n) { if (!valid(s, n, map)) out.push({ shipNo: s.shipNo, psNo: n }); });
    });
    return out;
  }

  function orders() {
    var sos = S.salesOrders.list(), list = ships();
    return S.pickingSlips.list().map(function (ps) {
      var need = {};
      (ps.lines || []).forEach(function (l) { need[l.soNo] = 1; });
      var related = sos.filter(function (s) { return need[s.soNo]; });
      var sh = list.filter(function (s) { return s.psNos.indexOf(ps.psNo) >= 0; })[0];
      return {
        psNo: ps.psNo, receivedAt: ps.createdAt, sentBy: ps.createdBy || '',
        payload: { ps: ps, salesOrders: related }, summary: global.TMSIF.summarize(ps),
        status: sh ? 'assigned' : 'open', shipNo: sh ? sh.shipNo : ''
      };
    });
  }

  // บันทึกรายการ Shipment ที่หน้า TMS แก้แล้ว — เขียนเฉพาะใบที่เปลี่ยน
  function saveShips(next) {
    var map = psMap(), cur = ships(), ok = true;
    next.forEach(function (s) {
      var old = cur.filter(function (x) { return x.shipNo === s.shipNo; })[0];
      if (old && JSON.stringify(old) === JSON.stringify(s)) return;
      var rec = JSON.parse(JSON.stringify(s));
      rec.psAt = {};
      rec.psNos.forEach(function (n) { if (map[n]) rec.psAt[n] = stamp(map[n]); });
      rec.updatedAt = new Date().toISOString();
      ok = S.shipments.upsert(rec) && ok;
    });
    cur.forEach(function (s) {
      if (!next.some(function (x) { return x.shipNo === s.shipNo; })) ok = S.shipments.remove(s.shipNo) && ok;
    });
    return ok;
  }

  function nextShipNo(datePart) {
    var head = 'SH' + datePart + '-', max = 0;
    S.shipments.list().forEach(function (s) {
      if (s.shipNo.indexOf(head) === 0) max = Math.max(max, +s.shipNo.slice(head.length) || 0);
    });
    return head + String(max + 1).padStart(3, '0');
  }

  // รูปแบบเดียวกับที่หน้า WMS ใช้ (object ตามเลข Shipment)
  function wmsShipments() {
    var all = orders(), out = {};
    ships().forEach(function (s) {
      var rec = global.WMSIF.buildShipmentPayload(s, all);
      rec.receivedAt = s.updatedAt || s.createdAt;
      out[s.shipNo] = rec;
    });
    return out;
  }
  function lastLoad() {
    var best = null;
    ships().forEach(function (s) {
      var at = s.updatedAt || s.createdAt;
      if (!best || at > best.at) best = { ref: s.shipNo, at: at };
    });
    return best;
  }

  /* ---------- login ด้วยบัญชี Firebase ---------- */
  var roles = [];
  function allowed() { return roles.indexOf(S.session.getRole()) >= 0; }

  global.TMTCloud = {
    on: S.backend() === 'firestore',
    orders: orders, ships: ships, lost: lost, saveShips: saveShips, nextShipNo: nextShipNo,
    wmsShipments: wmsShipments, lastLoad: lastLoad,

    // opt = { roles, onEnter(username), onChange() , onLogin() }
    boot: function (opt) {
      roles = opt.roles;
      var entered = false;
      S.onError(function (e) { alert(S.describeError(e.error)); });
      S.subscribe(function (ev) { if (ev.type === 'change' && entered && S.isAttached() && allowed()) opt.onChange(); });
      this._enter = function () { entered = true; opt.onEnter(S.session.getUser()); };
      var self = this;
      S.whenReady(function () { if (S.session.getUser() && allowed()) self._enter(); else opt.onLogin(); });
    },
    // คืน '' เมื่อสำเร็จ หรือข้อความ error ภาษาไทย
    signIn: function (username, password) {
      var self = this;
      return S.firebase()
        .then(function (fb) { return fb.signIn(username, password); })
        .then(function (profile) {
          if (roles.indexOf(profile.role) < 0) return 'บัญชีนี้ไม่มีสิทธิ์ใช้ระบบนี้';
          self._enter();
          return '';
        })
        .catch(function (e) { return S.describeError(e); });
    },
    signOut: function () { return S.firebase().then(function (fb) { return fb.signOut(); }); }
  };
})(window);
