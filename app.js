// Trang flycam 360° Tòa CHC01 – KĐT Thanh Hà (Photo Sphere Viewer 5)
// Dữ liệu cảnh + vị trí nhãn: du_lieu.js (sinh bởi cong_cu/dung_du_lieu.py). Chữ nội dung: noi_dung.js
import { Viewer } from '@photo-sphere-viewer/core';
import { MarkersPlugin } from '@photo-sphere-viewer/markers-plugin';
import { EquirectangularTilesAdapter } from '@photo-sphere-viewer/equirectangular-tiles-adapter';
import { AutorotatePlugin } from '@photo-sphere-viewer/autorotate-plugin';
import { Mesh, BufferGeometry, Float32BufferAttribute, MeshBasicMaterial, TextureLoader, CanvasTexture, DoubleSide, SRGBColorSpace, Vector3 } from 'three';

if (!window.GATE) {                                       // máy còn giữ trang cũ (chưa có khoá) -> tải lại bản mới nhất
  let n = 0; try { n = +sessionStorage.getItem('chc01-rl') || 0; sessionStorage.setItem('chc01-rl', n + 1); } catch (e) {}
  if (n < 2) location.replace(location.pathname + '?r=' + Date.now() + location.hash);
  else document.body.innerHTML = '<div style="position:fixed;inset:0;display:grid;place-items:center;padding:24px;background:#0b1d33;color:#fff;font:600 17px/1.5 sans-serif;text-align:center">Trang vừa được cập nhật.<br>Anh/chị vui lòng đóng và mở lại link.<br><br><a style="color:#e7c16b" href="tel:0969418896">Ms Phương · 0969 418 896</a></div>';
  await new Promise(() => {});
}
await window.GATE;                                       // chờ nhập đúng mã xem (index.html) rồi mới tải ảnh

{
  const T = window.TOUR, ND = window.NOI_DUNG, S = T.scenes;
  const $ = id => document.getElementById(id);
  const R = Math.PI / 180;
  const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const el = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  const mk = html => el(`<div class="mkw">${html}</div>`);   // bọc ngoài: thư viện gán display:block cho phần tử nhãn, giữ bố cục flex bên trong
  const wrap = a => ((a % 360) + 540) % 360 - 180;
  const st = { i: 0, layer: 'hientai', labels: true, plan: true, started: false, busy: false, mkAt: 0 };

  const ICON = {
    giaoduc: '<path d="M3 9l9-5 9 5-9 5z"/><path d="M7 11v5c3 2 7 2 10 0v-5"/>',
    canhquan: '<path d="M12 3c3 3 4 6 1 9h3c-1 3-3 4-4 4s-3-1-4-4h3C8 9 9 6 12 3z"/><path d="M12 16v5"/>',
    thuongmai: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8a3 3 0 0 1 6 0"/>',
    yte: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8v8M8 12h8"/>',
    toa: '<path d="M5 21V6l7-3 7 3v15"/><path d="M9 9h1M14 9h1M9 13h1M14 13h1M9 17h1M14 17h1M3 21h18"/>',
    drone: '<circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8 8l2.5 2.5M16 8l-2.5 2.5M8 16l2.5-2.5M16 16l-2.5-2.5"/><rect x="10" y="10" width="4" height="4" rx="1"/>',
  };
  const svg = (k, cls = '') => `<svg viewBox="0 0 24 24" class="${cls}">${ICON[k] || ''}</svg>`;
  const G = ND.nhom_tien_ich;

  // Điện thoại/máy tính bảng: tối đa mức 8192 px (ô 1024) để trình duyệt iPhone/Zalo không hết bộ nhớ.
  // Máy tính: thêm mức nét 12000 px (ô 1500) khi phóng to.
  const MOBILE = matchMedia('(pointer:coarse)').matches || Math.min(screen.width, screen.height) < 820;
  const LV = [{ width: 4096, cols: 4, rows: 2, p: '0' }, { width: 8192, cols: 8, rows: 4, p: 'm' }]
    .concat(MOBILE ? [] : [{ width: 12000, cols: 8, rows: 4, p: '1' }]);
  const AV = 'm2';                                       // phiên bản ảnh 360 (đổi khi dựng lại màu ảnh để máy khách tải ảnh mới)
  const panoOf = s => ({
    baseUrl: `pano/${s.id}/base.jpg?${AV}`,
    levels: LV.map(({ width, cols, rows }) => ({ width, cols, rows })),
    tileUrl: (c, r, l) => `pano/${s.id}/${LV[l].p}_${c}_${r}.jpg?${AV}`,
  });
  const portrait = () => innerHeight > innerWidth * 1.15;
  const sp = s => Math.max(-72, s.start.pitch - (portrait() ? 9 : 0));      // khung dọc: cúi thêm để CHC01 lên giữa
  const fromHash = () => { const m = location.hash.match(/^#canh-(\d+)$/); const n = m ? +m[1] - 1 : 0; return n >= 0 && n < S.length ? n : 0; };
  st.i = fromHash();
  const s0 = S[st.i];
  $('introBg').style.backgroundImage = `url(pano/${s0.id}/thumb.jpg?${AV})`;

  try {                                                 // điện thoại màn dpr 3: vẽ ở 2 là đủ nét, nhẹ hơn nhiều
    const real = window.devicePixelRatio || 1;
    const cap = (matchMedia('(pointer:coarse)').matches ? 1.75 : 2);
    if (real > cap) Object.defineProperty(window, 'devicePixelRatio', { get: () => cap, configurable: true });
  } catch (e) {}
  const viewer = new Viewer({
    container: $('viewer'),
    adapter: [EquirectangularTilesAdapter, { showErrorTile: false, baseBlur: true, antialias: !MOBILE }],
    panorama: panoOf(s0),
    defaultYaw: s0.start.yaw * R,
    defaultPitch: Math.min(0, s0.start.pitch + 14) * R,
    defaultZoomLvl: 0,
    minFov: 12, maxFov: 100,
    navbar: false, loadingImg: null, loadingTxt: '',
    mousewheelCtrlKey: false, touchmoveTwoFingers: false,
    plugins: [
      [MarkersPlugin, { defaultHoverScale: false }],
      [AutorotatePlugin, { autostartDelay: 14000, autostartOnIdle: true, autorotateSpeed: '0.6rpm' }],
    ],
  });
  const markers = viewer.getPlugin(MarkersPlugin);
  const auto = viewer.getPlugin(AutorotatePlugin);

  // ---------- Nhãn ----------
  const pp = a => a.map(([y, p]) => [y * R, p * R]);
  let DC = [];                                   // nhãn HTML + độ ưu tiên (để ẩn nhãn phụ khi bị đè)
  const reg = (elx, pri) => { DC.push({ el: elx, pri }); return elx; };
  function buildMarkers(s) {
    const L = [], qh = st.layer === 'quyhoach';
    DC = [];
    if (qh && s.kdt && s.kdt.length > 2) L.push({ id: 'kdt', polygon: pp(s.kdt), className: 'mk-line',
      svgStyle: { fill: 'rgba(255,255,255,0.04)', stroke: 'rgba(255,255,255,0.85)', strokeWidth: '2px', strokeDasharray: '8 6' },
      tooltip: 'Ranh KĐT Thanh Hà Cienco 5 (~400 ha)', data: { kind: 'kdt' } });
    for (const ln of s.lines) {
      if (ln.layer === 'quyhoach' && !qh) continue;
      ln.segs.forEach((sg, j) => L.push({ id: `ln-${ln.id}-${j}`, polyline: pp(sg), className: 'mk-line',
        svgStyle: { stroke: ln.color, strokeWidth: ln.layer === 'quyhoach' ? '4px' : '6px', strokeDasharray: ln.dash ? '12 9' : 'none',
          strokeLinecap: 'round', strokeLinejoin: 'round', strokeOpacity: ln.layer === 'quyhoach' ? '0.95' : '0.6' },
        tooltip: ln.name, data: { kind: 'line' } }));
      if (ln.label) L.push({ id: `lb-${ln.id}`, position: { yaw: ln.label[0] * R, pitch: ln.label[1] * R }, anchor: 'center center', zIndex: 20,
        element: reg(mk(`<div class="mk-road ${ln.layer === 'quyhoach' ? 'qh' : ''} ${ln.color === '#ffffff' ? 'w' : ''}" style="--c:${ln.color}">${esc(ln.name)}</div>`), ln.layer === 'quyhoach' ? 72 : 70),
        scale: { zoom: [0.9, 1.2] }, data: { kind: 'road', name: ln.name } });
    }
    for (const q of s.qh || []) {                       // khu quy hoạch quanh CHC01: viền mờ nét đứt + nhãn
      const col = (G[q.nhom] || G.canhquan).mau;
      L.push({ id: 'qh-' + q.id, polygon: pp(q.ring), className: 'mk-b12',
        svgStyle: { fill: col + '1f', stroke: 'rgba(255,255,255,0.75)', strokeWidth: '2px', strokeDasharray: '7 6', strokeLinejoin: 'round' }, data: { kind: 'qh' } });
      if (q.lab) L.push({ id: 'qhl-' + q.id, position: { yaw: q.lab[0] * R, pitch: q.lab[1] * R }, anchor: 'bottom center', zIndex: 28, scale: { zoom: [0.85, 1.2] },
        element: reg(mk(`<div class="mk mk-poi" style="--c:${col}"><div class="tag"><span class="ic">${svg(q.nhom)}</span><span><small>${esc(q.nho)}</small><b>${esc(q.ten).replace('|', '<br>')}</b></span></div><div class="pole"></div><div class="dot"></div></div>`), 58 - q.d / 1000),
        data: { kind: 'poi', m: { yaw: q.lab[0], pitch: q.lab[1] } } });
    }
    if (s.thcs && s.thcs.length > 2) L.push({ id: 'thcs', polygon: pp(s.thcs), className: 'mk-b12',
      svgStyle: { fill: 'rgba(76,157,255,0.28)', stroke: '#8cc4ff', strokeWidth: '2.5px', strokeDasharray: '9 6', strokeLinejoin: 'round' }, data: { kind: 'thcs' } });
    L.push({ id: 'b12', polygon: pp(s.b12), className: 'mk-b12',
      svgStyle: { fill: 'rgba(255,190,70,0.16)', stroke: '#ffc65a', strokeWidth: '3px', strokeLinejoin: 'round' },
      tooltip: { content: 'Lô B1.2 · CHC01 + 5 tòa NOXH', position: 'top center' }, data: { kind: 'c01' } });
    if (!st.plan || !MB) L.push({ id: 'plot', polygon: pp(s.plot), className: 'mk-b12',
      svgStyle: { fill: 'rgba(255,138,42,0.4)', stroke: '#ffffff', strokeWidth: '2px' }, data: { kind: 'c01' } });
    else {
      L.push({ id: 'plan-edge', polygon: planOutline(s), className: 'mk-b12',
        svgStyle: { fill: 'none', stroke: 'rgba(255,255,255,0.95)', strokeWidth: '2.5px', strokeLinejoin: 'round' }, data: { kind: 'plan' } });
    }
    for (const m of s.markers) {
      if (m.kind === 'poi') {
        const g = G[m.grp] || G.canhquan;
        L.push({ id: m.id, position: { yaw: m.yaw * R, pitch: m.pitch * R }, anchor: 'bottom center', zIndex: 30, scale: { zoom: [0.85, 1.25] },
          element: reg(mk(`<div class="mk mk-poi" style="--c:${g.mau}"><div class="tag"><span class="ic">${svg(m.grp)}</span><span><small>${esc(m.small)}</small><b>${esc(m.big).replace('|', '<br>')}</b></span></div><div class="pole"></div><div class="dot"></div></div>`), 60 - m.d / 1000),
          data: { kind: 'poi', m } });
      } else if (m.kind === 'far') {
        L.push({ id: m.id, position: { yaw: m.yaw * R, pitch: m.pitch * R }, anchor: 'bottom center', zIndex: 25, scale: { zoom: [0.9, 1.2] },
          element: reg(mk(`<div class="mk mk-far"><div class="t"><b>${esc(m.big)}</b><small>${esc(m.small)}</small></div><div class="pole"></div><div class="dot"></div></div>`), 40 - m.d / 10000),
          data: { kind: 'far', m } });
      }
    }
    for (const lk of s.links) {
      L.push({ id: `go-${lk.to}`, position: { yaw: lk.yaw * R, pitch: lk.pitch * R }, anchor: 'center center', zIndex: 35, scale: { zoom: [0.9, 1.15] },
        element: reg(mk(`<div class="mk-link"><span class="ic">${svg('drone')}</span>${esc(lk.ten)} · ${esc(lk.cao)} m</div>`), 90),
        tooltip: 'Bay tới điểm này', data: { kind: 'link', to: lk.to } });
    }
    const c = s.chc01;
    L.push({ id: 'c01', position: { yaw: c.yaw * R, pitch: c.pitch * R }, anchor: 'bottom center', zIndex: 60, scale: { zoom: [0.85, 1.2] },
      element: reg(mk(`<div class="mk mk-c01"><div class="card1"><span class="ic">${svg('toa')}</span><span><small>${esc(ND.nhom)}</small><b>TÒA CHC01</b><em>15 tầng · bàn giao dự kiến Q4/2027</em></span></div><div class="pole"></div><div class="dot"></div></div>`), 100),
      data: { kind: 'c01' } });
    return L;
  }

  // ---------- Mặt bằng tầng 2–15 đặt đúng vị trí, kích thước, hướng thật của tòa ----------
  const MB = T.mat_bang;
  const PV = MB ? MB.phuong_vi * R : 0;
  const UX = [Math.sin(PV), Math.cos(PV)], UY = [Math.sin(PV + Math.PI / 2), Math.cos(PV + Math.PI / 2)];   // dọc nhà (TB→ĐN), ngang nhà (ĐB→TN)
  const PH = MB ? MB.phong || 1 : 1;                    // hệ số phóng to mặt bằng cho dễ nhìn
  // neo mép Tây Bắc (dãy căn 01–05) đúng mép tòa thật -> phần phóng to chỉ nở vào trong lô B1.2, không chìa ra đường
  const CEN = MB ? [MB.tam[0] + UX[0] * (PH - 1) * MB.w / 2, MB.tam[1] + UX[1] * (PH - 1) * MB.w / 2] : [0, 0];
  const planToEnu = (x, y) => [CEN[0] + ((x - MB.w / 2) * UX[0] + (y - MB.h / 2) * UY[0]) * PH, CEN[1] + ((x - MB.w / 2) * UX[1] + (y - MB.h / 2) * UY[1]) * PH];
  const enuToPlan = (E, N) => { const a = (E - CEN[0]) / PH, b = (N - CEN[1]) / PH; return [a * UX[0] + b * UX[1] + MB.w / 2, a * UY[0] + b * UY[1] + MB.h / 2]; };
  function sph(s, E, N, z = 0) {                       // ENU (m) -> hướng nhìn trên ảnh 360 của cảnh s
    const dx = E - s.enu[0], dy = N - s.enu[1], d = Math.hypot(dx, dy);
    const zc = z - d * d / (2 * 6371000) * 0.87;
    return { yaw: wrap(Math.atan2(dx, dy) / R - s.heading0) * R, pitch: Math.atan2(zc - s.alt, Math.max(d, 1)), dist: Math.hypot(d, s.alt - zc) };
  }
  const planPt = (s, x, y) => { const q = sph(s, ...planToEnu(x, y)); return [q.yaw, q.pitch]; };
  function planOutline(s) {
    const [a, , m] = MB.khoi, Lx = a[2], Rx = MB.khoi[1][0], W = MB.w, H = MB.h;
    const P = [[0, 0], [Lx, 0], [Lx, m[1]], [Rx, m[1]], [Rx, 0], [W, 0], [W, H], [Rx, H], [Rx, m[3]], [Lx, m[3]], [Lx, H], [0, H]];
    const out = [];
    P.forEach((p, k) => { const q = P[(k + 1) % P.length]; for (let t = 0; t < 4; t++) out.push(planPt(s, p[0] + (q[0] - p[0]) * t / 4, p[1] + (q[1] - p[1]) * t / 4)); });
    return out;
  }
  // ---------- Lớp chữ in trên mặt đất (vẽ bằng canvas, nằm phẳng trên mặt đất như mặt bằng) ----------
  // Số căn to in thẳng vào mặt bằng + la bàn: chữ tự xoay đứng theo hướng người xem đang nhìn (đọc được ở mọi góc)
  const RO = { off: () => [MB.w / 2 * PH + 30, 0], H: 30 };          // la bàn: lệch theo trục dọc nhà về Đông Nam, hơi về Tây Nam (m); nửa cạnh khung (m)
  const roseCenter = () => { const [a, b] = RO.off(); return [CEN[0] + UX[0] * a + UY[0] * b, CEN[1] + UX[1] * a + UY[1] * b]; };
  const FONT = '"Be Vietnam Pro", "Segoe UI", Arial, sans-serif';
  const numCv = document.createElement('canvas'), roseCv = document.createElement('canvas');
  let numTex = null, roseTex = null;
  function drawNums(h) {                               // h: hướng la bàn người xem đang nhìn (độ)
    const t = MB.tex, CW = 1800, CH = Math.round(CW * (t.y1 - t.y0) / (t.x1 - t.x0)), k = CW / (t.x1 - t.x0);
    if (numCv.width !== CW) { numCv.width = CW; numCv.height = CH; }
    const g = numCv.getContext('2d'); g.clearRect(0, 0, CW, CH);
    const rot = (h - (MB.phuong_vi - 90)) * R;          // trên ảnh mặt bằng, phía trên = phương vị (trục nhà − 90°)
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    for (const u of MB.units) {
      const [x0, y0, x1, y1] = u.r, cx = ((x0 + x1) / 2 - t.x0) * k, cy = ((y0 + y1) / 2 - t.y0) * k;
      // cỡ chữ lớn nhất mà số (đã xoay theo hướng nhìn) vẫn nằm gọn trong ô căn
      const uw = (x1 - x0) * k * 0.9, uh = (y1 - y0) * k * 0.9, cs = Math.abs(Math.cos(rot)), sn = Math.abs(Math.sin(rot));
      const tw = 0.62 * u.so.length, th = 0.78;                            // khung chữ theo đơn vị cỡ chữ
      const fs = Math.min(170, uw / (tw * cs + th * sn), uh / (tw * sn + th * cs));
      g.save(); g.translate(cx, cy); g.rotate(rot);
      g.font = `800 ${fs}px ${FONT}`;
      g.lineWidth = fs * 0.16; g.strokeStyle = 'rgba(255,255,255,0.95)'; g.strokeText(u.so, 0, fs * 0.04);
      g.fillStyle = '#0b1d33'; g.fillText(u.so, 0, fs * 0.04);
      g.restore();
    }
    if (numTex) numTex.needsUpdate = true;
  }
  function drawRose(h) {
    const N = 1024, c = N / 2, px = N / (2 * RO.H);       // khung vuông, phía trên = Bắc thật
    if (roseCv.width !== N) { roseCv.width = roseCv.height = N; }
    const g = roseCv.getContext('2d'); g.clearRect(0, 0, N, N);
    const r = 13 * px;                                    // đĩa la bàn bán kính 13 m
    g.fillStyle = 'rgba(11,29,51,0.82)'; g.beginPath(); g.arc(c, c, r, 0, 7); g.fill();
    g.lineWidth = 0.9 * px; g.strokeStyle = '#ffffff'; g.stroke();
    g.lineWidth = 0.35 * px; g.strokeStyle = 'rgba(255,255,255,0.35)';
    g.beginPath(); g.moveTo(c - r, c); g.lineTo(c + r, c); g.moveTo(c, c - r); g.lineTo(c, c + r); g.stroke();
    const w = 0.24 * r;                                   // kim: nửa đỏ chỉ Bắc, nửa trắng chỉ Nam
    g.fillStyle = '#e8412f'; g.beginPath(); g.moveTo(c, c - r * 0.9); g.lineTo(c + w, c); g.lineTo(c - w, c); g.closePath(); g.fill();
    g.fillStyle = '#f2f2f2'; g.beginPath(); g.moveTo(c, c + r * 0.9); g.lineTo(c + w, c); g.lineTo(c - w, c); g.closePath(); g.fill();
    g.fillStyle = '#0b1d33'; g.beginPath(); g.arc(c, c, w * 0.45, 0, 7); g.fill();
    const lab = [['BẮC', 0, -1, true], ['ĐÔNG', 1, 0], ['NAM', 0, 1], ['TÂY', -1, 0]], rr = 21.5 * px, fs = 5.2 * px;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${fs}px ${FONT}`;
    for (const [txt, dx, dy, north] of lab) {
      const tw = g.measureText(txt).width, bw = tw + fs * 0.9, bh = fs * 1.45;
      g.save(); g.translate(c + dx * rr, c + dy * rr); g.rotate(h * R);
      g.fillStyle = north ? '#e8412f' : 'rgba(255,255,255,0.96)';
      g.beginPath(); g.roundRect(-bw / 2, -bh / 2, bw, bh, bh * 0.3); g.fill();
      g.fillStyle = north ? '#ffffff' : '#0b1d33'; g.fillText(txt, 0, fs * 0.06);
      g.restore();
    }
    if (roseTex) roseTex.needsUpdate = true;
  }
  function drawLabels(force) {
    if (!st.plan || !MB || !numTex) return;
    const h = heading();
    if (!force && Math.abs(wrap(h - st.lblH)) < 8) return;
    st.lblH = h; drawNums(h); drawRose(h); viewer.needsUpdate();
  }
  // khi bật mặt bằng: dời nhãn CHC01 ra mép trên cùng của mặt bằng trên màn hình (không che căn)
  const EDGE = () => [[MB.w / 2, -4 / PH], [MB.w / 2, MB.h + 4 / PH], [-4 / PH, MB.h / 2], [MB.w + 4 / PH, MB.h / 2]];
  function planVis() {
    if (!st.plan || !MB) return;
    const s = S[st.i], dir = viewer.dataHelper.sphericalCoordsToVector3(viewer.getPosition());
    const scr = ([x, y]) => {
      const [yw, pt] = planPt(s, x, y), p = { yaw: yw, pitch: pt };
      return viewer.dataHelper.sphericalCoordsToVector3(p).dot(dir) > 0 ? Object.assign(viewer.dataHelper.sphericalCoordsToViewerCoords(p), p) : null;
    };
    const pts = EDGE().map(scr).filter(Boolean);
    if (!pts.length) return;
    const top = pts.reduce((m, q) => (q.y < m.y ? q : m));
    const key = `${top.yaw.toFixed(3)},${top.pitch.toFixed(3)}`;
    if (key !== st.c01At) { st.c01At = key; try { markers.updateMarker({ id: 'c01', position: { yaw: top.yaw, pitch: top.pitch } }); } catch (e) {} }
  }
  // một tấm phẳng nằm trên mặt đất (4 góc ENU: TB-trên, ĐB-trên, ĐB-dưới, TB-dưới) mang ảnh tex
  function groundQuad(s, pts, tex, order) {
    const cs = pts.map(([E, N]) => sph(s, E, N, 0.3));
    const k = 9 / Math.max(...cs.map(c => c.dist));      // thu đều về trong mặt cầu ảnh (bán kính 10) -> vẫn là mặt phẳng, đúng phối cảnh
    const v = cs.map(c => viewer.dataHelper.sphericalCoordsToVector3({ yaw: c.yaw, pitch: c.pitch }, new Vector3(), c.dist * k));
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(v.flatMap(p => [p.x, p.y, p.z]), 3));
    g.setAttribute('uv', new Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 0], 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const m = new Mesh(g, new MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, side: DoubleSide }));
    m.renderOrder = order; viewer.renderer.addObject(m); return m;
  }
  // ---------- Chữ nổi 3D liên hệ treo trên bầu trời (ngẩng lên là thấy, 4 hướng) ----------
  function skyTextCanvas() {
    const L = ND.lien_he, F = '"Be Vietnam Pro",Arial,sans-serif';
    const cv = document.createElement('canvas'), g = cv.getContext('2d');
    const l1 = L.ten, l2 = L.sdt, f1 = 150, f2 = 210, D = 16;     // D: độ dày khối chữ
    g.font = `800 ${f2}px ${F}`; const w2 = g.measureText(l2).width;
    g.font = `800 ${f1}px ${F}`; const w1 = g.measureText(l1).width;
    cv.width = Math.ceil(Math.max(w1, w2) + 120 + D); cv.height = f1 + f2 + 150 + D;
    const lines = [[l1, f1, 40 + f1 * 0.85], [l2, f2, 40 + f1 + 35 + f2 * 0.85]];
    g.textAlign = 'center'; const cx = cv.width / 2 - D / 2;
    for (const [t, f, y] of lines) {
      g.font = `800 ${f}px ${F}`; g.lineJoin = 'round';
      g.save(); g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 28; g.shadowOffsetX = D + 6; g.shadowOffsetY = D + 10;
      g.fillStyle = '#3a2508'; g.fillText(t, cx + D, y + D); g.restore();            // bóng đổ
      for (let k = D; k >= 1; k--) {                                                 // khối đùn 3D
        g.fillStyle = `rgb(${Math.round(96 + 60 * (1 - k / D))},${Math.round(62 + 40 * (1 - k / D))},${Math.round(14 + 10 * (1 - k / D))})`;
        g.fillText(t, cx + k, y + k);
      }
      const gr = g.createLinearGradient(0, y - f * 0.85, 0, y + f * 0.1);           // mặt chữ vàng ánh kim
      gr.addColorStop(0, '#fff6d6'); gr.addColorStop(0.45, '#f2cf72'); gr.addColorStop(0.55, '#d9a93e'); gr.addColorStop(1, '#ffe39a');
      g.lineWidth = f * 0.05; g.strokeStyle = '#fffbe8'; g.strokeText(t, cx, y);
      g.fillStyle = gr; g.fillText(t, cx, y);
    }
    return cv;
  }
  let skyMeshes = [];
  function buildSky() {
    skyMeshes.forEach(m => { viewer.renderer.removeObject(m); m.geometry.dispose(); m.material.dispose(); }); skyMeshes = [];
    const cv = skyTextCanvas(), tex = texOf(new CanvasTexture(cv)), asp = cv.height / cv.width;
    const v = (yaw, pitch, r = 1) => viewer.dataHelper.sphericalCoordsToVector3({ yaw, pitch }, new Vector3(), r);
    const PITCH = 26 * R, RAD = 8, W = 2 * RAD * Math.tan(21 * R), Hh = W * asp;
    for (const yd of [0, 90, 180, 270]) {
      const y = yd * R, c = v(y, PITCH, RAD);
      const right = v(y + 0.01, PITCH).sub(v(y, PITCH)).normalize(), up = v(y, PITCH + 0.01).sub(v(y, PITCH)).normalize();
      const p = (a, b) => c.clone().addScaledVector(right, a * W / 2).addScaledVector(up, b * Hh / 2);
      const q = [p(-1, 1), p(1, 1), p(1, -1), p(-1, -1)];
      const geo = new BufferGeometry();
      geo.setAttribute('position', new Float32BufferAttribute(q.flatMap(o => [o.x, o.y, o.z]), 3));
      geo.setAttribute('uv', new Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 0], 2));
      geo.setIndex([0, 1, 2, 0, 2, 3]);
      const m = new Mesh(geo, new MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.95, depthTest: false, depthWrite: false, side: DoubleSide }));
      m.renderOrder = 90; viewer.renderer.addObject(m); skyMeshes.push(m);
    }
    viewer.needsUpdate();
  }
  let skyFont = false;                                   // tải cả bộ dấu tiếng Việt cho chữ vẽ trên canvas
  document.fonts && document.fonts.load('800 150px "Be Vietnam Pro"', ND.lien_he.ten + ' ' + ND.lien_he.sdt + ' ươ').then(() => { skyFont = true; if (skyMeshes.length) buildSky(); });
  let planMeshes = [], planTex = null;
  function removePlan() { planMeshes.forEach(m => { viewer.renderer.removeObject(m); m.geometry.dispose(); m.material.dispose(); }); planMeshes = []; viewer.needsUpdate(); }
  const texOf = (t) => { t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t; };
  function buildPlan(s) {
    removePlan();
    if (!st.plan || !MB) return;
    const t = MB.tex, box = [[t.x0, t.y0], [t.x1, t.y0], [t.x1, t.y1], [t.x0, t.y1]].map(([x, y]) => planToEnu(x, y));
    if (!planTex) planTex = texOf(new TextureLoader().load(MB.anh, () => viewer.needsUpdate()));
    if (!numTex) { numTex = texOf(new CanvasTexture(numCv)); roseTex = texOf(new CanvasTexture(roseCv)); }
    const [rx, ry] = roseCenter(), H = RO.H;
    planMeshes = [groundQuad(s, box, planTex, 100), groundQuad(s, box, numTex, 101),
      groundQuad(s, [[rx - H, ry + H], [rx + H, ry + H], [rx + H, ry - H], [rx - H, ry - H]], roseTex, 102)];
    drawLabels(true);
  }
  const MAT = {
    'ĐB': 'Đông Bắc: công viên, BV 10 ha (QH), Vành đai 3.5',
    'TN': 'Tây Nam: hồ điều hòa B2.1, khu thấp tầng xanh',
    'TB': 'Tây Bắc: liền kề B1.1, đại lộ 50 m, Metro số 2',
    'ĐN': 'Đông Nam: nội khu B1.2, hướng Vinhomes Olympic',
    'khe': 'Khe thoáng giữa hai cánh nhà',
  };
  let unitNow = null;
  function showUnit(u) {
    unitNow = u; const s = S[st.i], [x0, y0, x1, y1] = u.r;
    const ring = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => planPt(s, x, y));
    try { markers.removeMarker('unit-hl'); } catch (e) {}
    markers.addMarker({ id: 'unit-hl', polygon: ring, className: 'mk-unit', svgStyle: { fill: 'rgba(255,210,80,0.35)', stroke: '#ffd25a', strokeWidth: '3px' }, data: { kind: 'plan' } });
    $('uName').textContent = u.id.replace('CH', 'CH:');
    $('uType').textContent = u.loai;
    $('uArea').textContent = `${u.dt} m² tim tường${u.goc ? ' · căn góc' : ''} · tầng 2–15`;
    $('uView').innerHTML = u.mat.map(k => `<li>${esc(MAT[k] || k)}</li>`).join('');
    $('ucard').hidden = false;
  }
  function hideUnit() { unitNow = null; $('ucard').hidden = true; try { markers.removeMarker('unit-hl'); } catch (e) {} }
  viewer.addEventListener('click', ({ data }) => {
    if (!st.plan || !MB || data.rightclick) return;
    setTimeout(() => {
      if (Date.now() - st.mkAt < 400) return;              // bấm vào nhãn khác
      const s = S[st.i];
      if (data.pitch > -0.02) return hideUnit();
      const brg = data.yaw / R + s.heading0, d = s.alt / Math.tan(-data.pitch);
      const [x, y] = enuToPlan(s.enu[0] + d * Math.sin(brg * R), s.enu[1] + d * Math.cos(brg * R));
      const u = MB.units.find(q => x >= q.r[0] && x <= q.r[2] && y >= q.r[1] && y <= q.r[3]);
      u ? showUnit(u) : hideUnit();
    }, 30);
  });
  function lookAtPlan() {
    const [ra, rb] = RO.off(), off = [ra * 0.28, rb * 0.28];      // nhìn lệch nhẹ về phía la bàn để thấy cả tòa lẫn la bàn
    const s = S[st.i], c = sph(s, CEN[0] + UX[0] * off[0] + UY[0] * off[1], CEN[1] + UX[1] * off[0] + UY[1] * off[1]);
    const need = 3.0 * Math.atan(46 * PH / c.dist), asp = innerWidth / innerHeight;   // góc cần để thấy trọn tòa (theo chiều hẹp hơn của màn)
    const vf = Math.min(90, Math.max(14, (asp < 1 ? 2 * Math.atan(Math.tan(need / 2) / asp) : need) / R));
    viewer.animate({ yaw: c.yaw, pitch: c.pitch, zoom: Math.round((100 - vf) / 88 * 100), speed: 1400 });
  }

  const refreshMarkers = () => { markers.setMarkers(buildMarkers(S[st.i])); DC.sort((a, b) => b.pri - a.pri); st.c01At = ''; requestAnimationFrame(() => { planVis(); declutter(); }); };
  // ẩn nhãn ưu tiên thấp khi bị nhãn quan trọng hơn che (tính lại mỗi khung hình khi xoay/phóng)
  function declutter() {
    const taken = [];
    for (const d of DC) {
      const w = d.el.parentElement;
      if (!w || !w.classList.contains('psv-marker--visible')) { w && w.classList.remove('clash'); continue; }
      const r = (d.el.querySelector('.card1,.tag,.t') || d.el).getBoundingClientRect();
      if (!r.width) continue;
      const hit = taken.some(t => r.left < t.right + 4 && r.right > t.left - 4 && r.top < t.bottom + 3 && r.bottom > t.top - 3);
      w.classList.toggle('clash', hit);
      if (!hit) taken.push(r);
    }
  }
  let dcq = 0;
  let dcLast = 0;
  viewer.addEventListener('render', () => { const now = performance.now(); if (dcq || now - dcLast < 120) { if (!dcq) dcq = setTimeout(() => { dcq = 0; dcLast = performance.now(); planVis(); declutter(); }, 130); return; } dcLast = now; planVis(); declutter(); });

  markers.addEventListener('select-marker', ({ marker }) => {
    st.mkAt = Date.now();
    const d = marker.config.data || {};
    if (d.kind === 'c01') openPanel('tq');
    else if (d.kind === 'unit') showUnit(d.u);
    else if (d.kind === 'link') flyTo(S.findIndex(s => s.id === d.to));
    else if (d.kind === 'poi' || d.kind === 'far') viewer.animate({ yaw: d.m.yaw * R, pitch: (d.m.pitch + 6) * R, zoom: 62, speed: 1100 });
    else if (d.kind === 'road') toast(d.name);
  });

  // ---------- Chuyển cảnh ----------
  const heading = () => wrap(viewer.getPosition().yaw / R + S[st.i].heading0 + 180) + 180;
  async function go(i, { yaw, pitch, zoom } = {}) {
    if (i < 0 || i >= S.length || st.busy || i === st.i && st.started) return;
    st.busy = true;
    const s = S[i];
    st.i = i; markers.clearMarkers(); hideUnit(); removePlan(); updateUI();
    try {
      await viewer.setPanorama(panoOf(s), {
        position: { yaw: (yaw ?? s.start.yaw) * R, pitch: (pitch ?? sp(s)) * R },
        zoom: zoom ?? s.start.zoom, showLoader: false,
        transition: { speed: 1100, rotation: false, effect: 'fade' },
      });
    } catch (e) { /* bỏ qua khi người xem bấm chuyển liên tục */ }
    st.busy = false;
    auto.setOptions({ autorotatePitch: viewer.getPosition().pitch });
    refreshMarkers(); buildPlan(s); drawMaps();
    try { history.replaceState(null, '', `#canh-${i + 1}`); } catch (e) {}
  }
  // giữ nguyên hướng nhìn la bàn (dùng khi đổi độ cao cùng một điểm)
  function goKeep(i) {
    const p = viewer.getPosition(), h = heading();
    go(i, { yaw: wrap(h - S[i].heading0), pitch: p.pitch / R, zoom: viewer.getZoomLevel() });
  }
  // bay tới điểm khác: điểm xa -> quay về CHC01 (góc nhìn đầu của cảnh); cùng điểm (khác độ cao) -> giữ hướng nhìn
  function flyTo(i) {
    if (i < 0) return;
    const a = S[st.i], b = S[i];
    Math.hypot(b.enu[0] - a.enu[0], b.enu[1] - a.enu[1]) > 60 ? go(i) : goKeep(i);
  }

  // ---------- Giao diện ----------
  function updateUI() {
    const s = S[st.i];
    $('sceneNum').textContent = `${st.i + 1}/${S.length}`;
    $('sceneName').textContent = s.ten;
    $('sceneAlt').textContent = `${s.mo_ta} · bay ${s.cao} m`;
    $('sceneLine').textContent = `${s.ten} · ${s.cao} m`;
    document.querySelectorAll('.th').forEach((b, k) => b.classList.toggle('on', k === st.i));
    const stack = (T.stacks || []).find(g => g.includes(s.id));
    $('altBox').hidden = !stack;
    if (stack) $('altBtns').innerHTML = stack.slice().sort((a, b) => S.find(x => x.id === b).cao - S.find(x => x.id === a).cao)
      .map(id => { const x = S.find(q => q.id === id); return `<button type="button" class="altb ${id === s.id ? 'on' : ''}" data-id="${id}">${x.cao}<small>mét</small></button>`; }).join('');
    $('btnPrev').disabled = st.i === 0; $('btnNext').disabled = st.i === S.length - 1;
  }
  $('altBtns').addEventListener('click', e => { const b = e.target.closest('.altb'); if (b) goKeep(S.findIndex(s => s.id === b.dataset.id)); });
  $('strip').innerHTML = S.map((s, k) => `<button type="button" class="th" data-i="${k}"><img src="pano/${s.id}/thumb.jpg?${AV}" alt="" loading="lazy"><span>${esc(s.ten)}<small>Bay ${s.cao} m</small></span></button>`).join('');
  $('strip').addEventListener('click', e => { const b = e.target.closest('.th'); if (b) go(+b.dataset.i); });
  $('btnStrip').addEventListener('click', () => { const o = $('strip').hidden; $('strip').hidden = !o; $('dock').classList.toggle('open', o); if (o) $('strip').children[st.i]?.scrollIntoView({ inline: 'center', block: 'nearest' }); });
  $('btnPrev').addEventListener('click', () => go(st.i - 1));
  $('btnNext').addEventListener('click', () => go(st.i + 1));
  $('btnIn').addEventListener('click', () => viewer.zoomIn(12));
  $('btnOut').addEventListener('click', () => viewer.zoomOut(12));
  $('btnRot').addEventListener('click', () => auto.toggle());
  auto.addEventListener('autorotate', e => $('btnRot').classList.toggle('on', e.autorotateEnabled));
  $('btnFs').addEventListener('click', () => { try { viewer.toggleFullscreen(); } catch (e) { toast('Trình duyệt không cho toàn màn hình'); } });
  $('btnShare').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(location.href); toast('Đã sao chép liên kết cảnh này'); }
    catch (e) { toast(location.href); }
  });
  document.querySelectorAll('.seg[data-layer]').forEach(b => b.addEventListener('click', () => {
    st.layer = b.dataset.layer;
    document.querySelectorAll('.seg[data-layer]').forEach(x => x.classList.toggle('on', x === b));
    refreshMarkers();
    if (st.layer === 'quyhoach') toast('Đang hiện hướng tuyến quy hoạch (minh họa)');
  }));
  $('btnPlan').addEventListener('click', () => {
    st.plan = !st.plan; $('btnPlan').classList.toggle('on', st.plan);
    hideUnit(); refreshMarkers(); buildPlan(S[st.i]);
    if (st.plan) { toast('Mặt bằng phóng to ×1,6 · bấm vào căn để xem'); lookAtPlan(); }
  });
  $('ucardX').addEventListener('click', hideUnit);
  $('uPlan').addEventListener('click', () => unitNow && openLb(unitNow.ban_ve.map((f, k) => ({ src: f, cap: k === 0 && unitNow.ban_ve.length > 1 ? `Bản vẽ căn ${unitNow.id.replace('CH', 'CH:')} (hồ sơ CĐT)` : `Mẫu căn ${unitNow.loai} cùng dòng` })), 0));
  $('uAsk').addEventListener('click', () => { if (!unitNow) return; $('ctaText').textContent = `Nhận báo giá căn ${unitNow.id.replace('CH', 'CH:')} (${unitNow.loai} · ${unitNow.dt} m²) và các căn cùng dòng ở tầng còn trống.`; open('contact'); });
  $('btnLabels').addEventListener('click', () => {
    st.labels = !st.labels; $('btnLabels').classList.toggle('on', st.labels);
    $('viewer').classList.toggle('hide-labels', !st.labels);
  });

  // ---------- Bản đồ nhỏ (xoay theo hướng nhìn) + bản đồ lớn ----------
  const M = T.ban_do, MS = 1024;
  const mx = e => (e[0] - M.x0) / (M.x1 - M.x0) * MS, my = e => (M.y1 - e[1]) / (M.y1 - M.y0) * MS;
  const b12pts = T.b12_enu.map(e => `${mx(e).toFixed(1)},${my(e).toFixed(1)}`).join(' ');
  function mapSvg(big) {
    const s = S[st.i];
    const pts = S.map((x, k) => {
      const on = k === st.i, same = S.filter(y => Math.hypot(y.enu[0] - x.enu[0], y.enu[1] - x.enu[1]) < 30);
      if (same[0] !== x && !on) return '';
      return `<g class="pt" data-i="${k}"><circle cx="${mx(x.enu)}" cy="${my(x.enu)}" r="${big ? 11 : 11}" fill="${on ? '#e6b35a' : 'rgba(8,22,40,.85)'}" stroke="#fff" stroke-width="${big ? 3 : 4}"/>${big ? `<text x="${mx(x.enu)}" y="${my(x.enu) + 4}" text-anchor="middle" font-size="11" font-weight="800" fill="${on ? '#1d1406' : '#fff'}">${k + 1}</text>` : ''}</g>`;
    }).join('');
    const c = T.chc01_enu;
    return `<polygon points="${b12pts}" fill="rgba(255,190,70,.25)" stroke="#ffc65a" stroke-width="${big ? 3 : 5}"/>
      <circle cx="${mx(c)}" cy="${my(c)}" r="${big ? 7 : 14}" fill="#ff8a2a" stroke="#fff" stroke-width="3"/>
      ${big ? `<text x="${mx(c) - 14}" y="${my(c) - 14}" text-anchor="end" font-size="14" font-weight="800" fill="#fff" stroke="#0b1d33" stroke-width="3" paint-order="stroke">CHC01</text>` : ''}${pts}`;
  }
  function cone(cx, cy, r, hdg, fov) {
    const a0 = (hdg - fov / 2 - 90) * R, a1 = (hdg + fov / 2 - 90) * R;
    return `<path d="M${cx},${cy} L${cx + r * Math.cos(a0)},${cy + r * Math.sin(a0)} A${r},${r} 0 0 1 ${cx + r * Math.cos(a1)},${cy + r * Math.sin(a1)} Z" fill="url(#cg)" stroke="rgba(255,255,255,.7)" stroke-width="1.5"/>`;
  }
  const GRAD = '<defs><radialGradient id="cg"><stop offset="0" stop-color="#f7c66d" stop-opacity=".85"/><stop offset="1" stop-color="#f7c66d" stop-opacity=".1"/></radialGradient></defs>';
  function hfov() {
    const v = viewer.state.vFov || 60, a = innerWidth / innerHeight;
    return 2 * Math.atan(Math.tan(v * R / 2) * a) / R;
  }
  const mini = $('miniMap');
  mini.innerHTML = `<div class="mm-rot" id="mmRot"><img src="img/ban-do.jpg" alt=""><svg viewBox="0 0 ${MS} ${MS}" id="miniSvg"></svg></div><svg class="mm-cone" viewBox="0 0 100 100" id="miniCone"></svg>`;
  const SPAN_M = 1900;                       // số mét hiển thị ngang qua bản đồ nhỏ
  function drawMaps() { $('miniSvg').innerHTML = mapSvg(false); $('bigSvg').innerHTML = GRAD + mapSvg(true); updateCompass(); }
  function updateCompass() {
    const s = S[st.i], h = heading(), W = mini.clientWidth || 140;
    const k = W / SPAN_M, size = (M.x1 - M.x0) * k;
    const px = mx(s.enu) / MS * size, py = my(s.enu) / MS * size;
    const r = $('mmRot');
    r.style.width = r.style.height = size + 'px';
    r.style.transformOrigin = `${px}px ${py}px`;
    r.style.transform = `translate(${W / 2 - px}px,${W / 2 - py}px) rotate(${-h}deg)`;
    $('miniCone').innerHTML = GRAD + cone(50, 50, 46, 0, Math.min(150, hfov())) + '<circle cx="50" cy="50" r="4" fill="#fff" stroke="#0b1d33" stroke-width="2"/>';
    const C0 = ($('mini').clientWidth || 150) / 2, RR = C0 - 1;
    $('rose').querySelectorAll('i').forEach((e, k) => { const a = (k * 90 - h) * R; e.style.left = `${C0 + RR * Math.sin(a)}px`; e.style.top = `${C0 - RR * Math.cos(a)}px`; });
    if ($('mapBig').classList.contains('open')) {
      const c = cone(mx(s.enu), my(s.enu), 110, h, Math.min(150, hfov()));
      const old = $('bigSvg').querySelector('.bc'); if (old) old.remove();
      $('bigSvg').insertAdjacentHTML('afterbegin', `<g class="bc">${c}</g>`);
    }
  }
  let lblT = 0;
  viewer.addEventListener('position-updated', () => { updateCompass(); clearTimeout(lblT); lblT = setTimeout(() => drawLabels(), 180); });
  viewer.addEventListener('zoom-updated', updateCompass);
  addEventListener('resize', updateCompass);
  $('mini').addEventListener('click', () => { open('mapBig'); updateCompass(); });
  $('bigSvg').addEventListener('click', e => { const g = e.target.closest('.pt'); if (g) { close('mapBig'); flyTo(+g.dataset.i); } });

  // ---------- Bảng thông tin ----------
  const TABS = {
    tq: () => `<div class="hero"><img src="img/phoi-canh.jpg" alt="Phối cảnh tòa CHC01"><span>Phối cảnh theo hồ sơ CĐT</span></div>
      <div class="stats">${ND.thong_so.map(([a, b, c]) => `<div class="stat"><b>${esc(a)}</b><span>${esc(b)}</span><small>${esc(c)}</small></div>`).join('')}</div>
      <dl class="kv">${ND.tong_quan.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
      <p class="note">${esc(ND.ghi_chu)}</p>`,
    ch: () => `<button type="button" class="seg on" id="btnShowPlan" style="margin-bottom:14px">Xem mặt bằng đặt đúng vị trí trên ảnh 360°</button>${bangDT()}<div class="cards">${ND.can_ho.map((c, k) => `<button type="button" class="card" data-lb="ch" data-k="${k}"><img src="${esc(c.anh)}" alt="${esc(c.ten)}" loading="lazy"><span><b>${esc(c.ten)}</b><small>${esc(c.mo_ta)}</small></span></button>`).join('')}</div>`,
    kn: () => `<ul class="list">${ND.ket_noi.map(([a, b, l]) => `<li><i class="${l === 'quyhoach' ? 'qh' : ''}"></i><span><b>${esc(a)}</b><small>${esc(b)}</small></span></li>`).join('')}</ul>
      <button type="button" class="seg on" id="btnShowQh" style="margin-top:14px">Xem hướng tuyến trên ảnh 360°</button>
      <p class="note">Hướng tuyến Vành đai 3.5, Vành đai 4, Metro 2–6–7 vẽ minh họa theo quy hoạch; vị trí chính xác theo hồ sơ cơ quan có thẩm quyền.</p>`,
    ti: () => {
      const s = S[st.i], pois = s.markers.filter(m => m.kind === 'poi');
      return Object.entries(G).map(([g, v]) => {
        const items = pois.filter(m => m.grp === g); if (!items.length) return '';
        return `<h3 style="color:${v.mau}">${esc(v.ten)}</h3><ul class="list">${items.map(m => `<li><i style="background:${v.mau}"></i><span><b>${esc(m.big).replace('|', ' – ')}</b><small>${esc(m.small)}</small></span><button type="button" data-poi="${esc(m.id)}">Xem</button></li>`).join('')}</ul>`;
      }).join('') + '<p class="note">Thời gian đi bộ tính từ tòa CHC01 (ước tính).</p>';
    },
  };
  // bảng diện tích từng căn theo mặt bằng tầng 2–15 (gom theo diện tích)
  function bangDT() {
    if (!MB) return '';
    const g = {};
    for (const u of MB.units) { const k = u.loai + '|' + u.dt; (g[k] = g[k] || []).push(u.so); }
    const rows = Object.entries(g).map(([k, v]) => { const [l, d] = k.split('|'); return { l, d, v, n: parseFloat(d.replace(',', '.')) }; })
      .sort((a, b) => b.n - a.n);
    return `<h3 style="margin-top:0">Diện tích từng căn (tim tường, tầng 2–15)</h3><ul class="list">${rows.map(r =>
      `<li><i></i><span><b>${esc(r.d)} m² · ${esc(r.l)}</b><small>${r.v.length} căn/tầng: ${r.v.map(x => 'CH' + esc(x)).join(', ')}</small></span></li>`).join('')}</ul><div style="height:14px"></div>`;
  }
  let tab = 'tq';
  function renderTab() {
    $('panelBody').innerHTML = TABS[tab]();
    document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
    $('panelBody').scrollTop = 0;
  }
  function openPanel(t) { tab = t || tab; renderTab(); open('panel'); }
  $('tabs').addEventListener('click', e => { const b = e.target.closest('button[data-tab]'); if (b) { tab = b.dataset.tab; renderTab(); } });
  $('panelBody').addEventListener('click', e => {
    const c = e.target.closest('[data-lb]'); if (c) return openLb(ND.can_ho.map(x => ({ src: x.anh, cap: x.ten })), +c.dataset.k);
    const p = e.target.closest('[data-poi]');
    if (p) { const m = S[st.i].markers.find(x => x.id === p.dataset.poi); if (m) { closeAll(); viewer.animate({ yaw: m.yaw * R, pitch: (m.pitch + 6) * R, zoom: 60, speed: 1200 }); } }
    if (e.target.closest('#btnShowPlan')) { closeAll(); if (!st.plan) $('btnPlan').click(); else lookAtPlan(); return; }
    if (e.target.closest('#btnShowQh')) { closeAll(); document.querySelector('.seg[data-layer="quyhoach"]').click(); viewer.animate({ pitch: -12 * R, zoom: 10, speed: 1000 }); }
  });
  $('btnInfo').addEventListener('click', () => openPanel('tq'));

  // ---------- Ảnh lớn ----------
  let lbItems = [];
  function openLb(items, k) {
    lbItems = items;
    $('lbTrack').innerHTML = items.map((x, j) => `<figure><img src="${esc(x.src)}" alt="${esc(x.cap)}" loading="${Math.abs(j - k) < 2 ? 'eager' : 'lazy'}"></figure>`).join('');
    open('lb');
    requestAnimationFrame(() => { $('lbTrack').scrollTo({ left: k * $('lbTrack').clientWidth, behavior: 'instant' }); lbCap(); });
  }
  const lbIdx = () => Math.round($('lbTrack').scrollLeft / Math.max(1, $('lbTrack').clientWidth));
  function lbCap() { const k = lbIdx(); $('lbCap').textContent = `${lbItems[k]?.cap || ''} · ${k + 1}/${lbItems.length}`; }
  const lbGo = d => $('lbTrack').scrollTo({ left: (lbIdx() + d) * $('lbTrack').clientWidth, behavior: 'smooth' });
  $('lbTrack').addEventListener('scroll', () => requestAnimationFrame(lbCap), { passive: true });
  $('lbPrev').addEventListener('click', () => lbGo(-1));
  $('lbNext').addEventListener('click', () => lbGo(1));
  $('btnPhotos').addEventListener('click', () => openLb(T.anh.map((f, j) => ({ src: f, cap: `Ảnh flycam 18/12/2026` })), 0));

  // ---------- Liên hệ ----------
  const L = ND.lien_he;
  $('ctaText').textContent = L.loi_moi;
  $('callTxt').textContent = L.ten + ' · ' + L.sdt;
  $('topline').href = 'tel:' + L.sdt.replace(/\s/g, '');
  $('topline').innerHTML = '<svg viewBox="0 0 24 24"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1"/></svg>' + L.ten + ' · <b>' + L.sdt + '</b>';
  {                                                       // chữ chìm lặp chéo trên nền ảnh 360 và ảnh xem lớn
    const txt = `${L.ten} · ${L.sdt}`, W = 380, H = 220;
    const t = (x, y) => `<text x="${x}" y="${y}" transform="rotate(-22 ${x} ${y})" text-anchor="middle" font-family="Be Vietnam Pro,Arial,sans-serif" font-size="17" font-weight="800" fill="rgba(255,255,255,.24)" stroke="rgba(0,0,0,.14)" stroke-width=".7">${txt}</text>`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${t(W * .25, H * .3)}${t(W * .75, H * .8)}</svg>`;
    const bg = `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}")`;
    const w2 = document.createElement('div'); w2.className = 'wm'; w2.style.backgroundImage = bg; $('lb').appendChild(w2);
  }
  $('callLink').href = 'tel:' + L.sdt.replace(/\s/g, '');
  $('zaloLink').href = 'https://zalo.me/' + L.zalo;
  $('zaloLink').target = '_blank'; $('zaloLink').rel = 'noopener';
  $('btnCta').addEventListener('click', () => { $('ctaText').textContent = L.loi_moi; open('contact'); });
  $('btnCopyPhone').addEventListener('click', async () => { try { await navigator.clipboard.writeText(L.sdt.replace(/\s/g, '')); toast('Đã sao chép số ' + L.sdt); } catch (e) { toast(L.sdt); } });

  // ---------- Lớp phủ chung ----------
  function open(id) { $(id).classList.add('open'); $(id).setAttribute('aria-hidden', 'false'); if (id === 'panel') $('btnInfo').classList.add('on'); }
  function close(id) { $(id).classList.remove('open'); $(id).setAttribute('aria-hidden', 'true'); if (id === 'panel') $('btnInfo').classList.remove('on'); }
  const closeAll = () => ['panel', 'contact', 'lb', 'mapBig'].forEach(close);
  document.addEventListener('click', e => { const b = e.target.closest('[data-close]'); if (b) close(b.dataset.close); });
  ['contact', 'mapBig'].forEach(id => $(id).addEventListener('click', e => { if (e.target === $(id)) close(id); }));
  addEventListener('keydown', e => {
    if (e.key === 'Escape') closeAll();
    if ($('lb').classList.contains('open') && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) lbGo(e.key === 'ArrowLeft' ? -1 : 1);
    else if (!e.target.closest('input,textarea') && (e.key === 'PageUp' || e.key === 'PageDown')) go(st.i + (e.key === 'PageUp' ? -1 : 1));
  });
  let toastT;
  function toast(t) { const x = $('toast'); x.textContent = t; x.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => x.classList.remove('show'), 2600); }
  addEventListener('hashchange', () => { const n = fromHash(); if (n !== st.i) go(n); });

  // ---------- Mở đầu ----------
  viewer.addEventListener('load-progress', e => { $('loadBar').style.width = Math.round(e.progress) + '%'; });
  viewer.addEventListener('ready', () => {
    $('loadBar').style.width = '100%';
    $('btnStart').disabled = false; $('startTxt').textContent = 'Khám phá 360°';
    updateUI(); drawMaps(); buildPlan(S[st.i]); buildSky();
  }, { once: true });
  document.fonts && document.fonts.ready.then(() => drawLabels(true));
  $('btnStart').addEventListener('click', () => {
    $('intro').classList.add('off'); st.started = true;
    const s = S[st.i];
    auto.setOptions({ autorotatePitch: sp(s) * R });
    viewer.animate({ yaw: s.start.yaw * R, pitch: sp(s) * R, zoom: s.start.zoom, speed: 2600 })
      .then(() => { refreshMarkers(); setTimeout(() => { $('hint').classList.add('show'); setTimeout(() => $('hint').classList.remove('show'), 3600); }, 600); if (st.plan) setTimeout(() => toast('Mặt bằng tầng 2–15 (phóng to ×1,6) · bấm vào căn để xem'), 5200); });
  });
  $('viewer').addEventListener('pointerdown', () => $('hint').classList.remove('show'));
  updateUI();
}
