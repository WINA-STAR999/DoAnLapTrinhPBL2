// Bo sinh anh Bia sach (Cover) va Gay sach (Spine) nghe thuat tren Canvas
// Lay cam hung truc tiep tu co che Silkscreen VHS / Classic Edition trong leon-vasari-vhs.html
// Ket hop du lieu that cua lop Sach (maSach, tenSach, tacGia, theLoai, namXB, viTri)

const artCache = new Map();

// Bang mau nghe thuat rieng cho tung cuon sach de ke 3D Top 10 va Book List song dong
const BOOK_PALETTES = [
  { bg: '#182438', primary: '#D4A253', secondary: '#2B5B84', ink: '#F4EFE6', paper: '#EAE3D5', motif: 'circuit' },
  { bg: '#2C1B18', primary: '#E07A5F', secondary: '#D4A359', ink: '#F5EFE6', paper: '#EFE8DC', motif: 'arch' },
  { bg: '#172A24', primary: '#52B788', secondary: '#E2B76A', ink: '#F2EFE9', paper: '#E8E4DA', motif: 'grid' },
  { bg: '#1F2033', primary: '#818CF8', secondary: '#E2B76A', ink: '#F3EFE6', paper: '#EAE6DF', motif: 'rings' },
  { bg: '#2A1E2D', primary: '#E5989B', secondary: '#D4A359', ink: '#F6F0E8', paper: '#EDE6DC', motif: 'waves' },
  { bg: '#152536', primary: '#38BDF8', secondary: '#F59E0B', ink: '#F2F5F8', paper: '#E7ECEF', motif: ' monolith' },
  { bg: '#292218', primary: '#E2B76A', secondary: '#B45309', ink: '#F6F1E7', paper: '#EFE9DD', motif: 'neural' },
  { bg: '#1D292B', primary: '#4FD1C5', secondary: '#D69E2E', ink: '#F0F4F5', paper: '#E6ECEC', motif: 'layers' },
  { bg: '#2B1922', primary: '#F472B6', secondary: '#E2B76A', ink: '#F8F0F5', paper: '#EFE6EB', motif: 'network' },
  { bg: '#1C241E', primary: '#A3E635', secondary: '#D4A253', ink: '#F3F6F0', paper: '#E9EDE6', motif: 'prism' },
  { bg: '#251D1A', primary: '#FB923C', secondary: '#38BDF8', ink: '#F7F2EE', paper: '#EFE8E2', motif: 'columns' },
  { bg: '#161F30', primary: '#60A5FA', secondary: '#E2B76A', ink: '#F2F5FA', paper: '#E8ECF2', motif: 'compass' },
];

// Bo nhan phu tieng Viet co dau cho cac tua sach trong kho de hien thi dep tren bia
const VIETNAMESE_DISPLAY_TITLES = {
  BK001: { title: 'Cấu Trúc Dữ Liệu & Giải Thuật', sub: 'DATA STRUCTURES & ALGORITHMS' },
  BK002: { title: 'Lập Trình Hướng Đối Tượng C++', sub: 'OBJECT-ORIENTED PROGRAMMING' },
  BK003: { title: 'Design Patterns: OO Software', sub: 'GANG OF FOUR CLASSIC EDITION' },
  BK004: { title: 'Clean Architecture', sub: 'KIẾN TRÚC PHẦN MỀM BỀN VỮNG' },
  BK005: { title: 'Giải Thuật & Lập Trình', sub: 'ALGORITHMIC PROBLEM SOLVING' },
  BK006: { title: 'Clean Code: Mã Nguồn Sạch', sub: 'A HANDBOOK OF AGILE CRAFTSMANSHIP' },
  BK007: { title: 'Trí Tuệ Nhân Tạo & Học Máy', sub: 'ARTIFICIAL INTELLIGENCE' },
  BK008: { title: 'Hệ Điều Hành: Khái Niệm & Thiết Kế', sub: 'OPERATING SYSTEM CONCEPTS' },
  BK009: { title: 'Mạng Máy Tính Từ Trên Xuống', sub: 'COMPUTER NETWORKING TOP-DOWN' },
  BK010: { title: 'Refactoring: Cải Tiến Mã Nguồn', sub: 'IMPROVING EXISTING CODE DESIGN' },
  BK011: { title: 'Cơ Sở Dữ Liệu & Hệ Quản Trị SQL', sub: 'FUNDAMENTALS OF DATABASE SYSTEMS' },
  BK012: { title: 'The Pragmatic Programmer', sub: 'LẬP TRÌNH VIÊN THỰC DỤNG' },
};

const GENRE_LABELS = {
  'Giao Trinh': 'Giáo trình Đại học',
  'Cong Nghe Phan Mem': 'Công nghệ Phần mềm',
  'Tham Khao': 'Tài liệu Tham khảo',
  'Tri Tue Nhan Tao': 'Trí tuệ Nhân tạo',
  'He Thong Mang': 'Hệ thống & Mạng',
};

export function getDisplayTitle(book) {
  if (!book) return '';
  const mapped = VIETNAMESE_DISPLAY_TITLES[book.maSach];
  return mapped ? mapped.title : book.tenSach;
}

export function getDisplaySubtitle(book) {
  if (!book) return '';
  const mapped = VIETNAMESE_DISPLAY_TITLES[book.maSach];
  return mapped ? mapped.sub : (book.theLoai || 'AURELIA COLLECTION').toUpperCase();
}

export function getDisplayGenre(theLoai) {
  return GENRE_LABELS[theLoai] || theLoai || 'Chuyên khảo';
}

function getBookIndex(maSach) {
  const num = parseInt(String(maSach || 'BK001').replace(/\D/g, ''), 10);
  return Number.isNaN(num) ? 0 : Math.max(0, num - 1);
}

// Ham ngat dong van ban tren Canvas
function wrapTextLines(ctx, text, maxWidth) {
  const words = String(text || '').split(/\s+/);
  const lines = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 3);
}

// Ve hoa tiet nghe thuat o trung tam bia sach
function drawCenterMotif(ctx, idx, ax, ay, aw, ah, pal) {
  const cx = ax + aw * 0.5;
  const cy = ay + ah * 0.44;
  const r = Math.min(aw, ah) * 0.31;

  ctx.save();
  // Nen khung tranh trung tam
  const grad = ctx.createLinearGradient(ax, ay, ax + aw, ay + ah);
  grad.addColorStop(0, pal.bg);
  grad.addColorStop(1, '#0D1017');
  ctx.fillStyle = grad;
  ctx.fillRect(ax, ay, aw, ah);

  // Luoitoa do ky thuat mo
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.lineWidth = 1;
  const step = aw / 6;
  for (let i = 1; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(ax + i * step, ay);
    ctx.lineTo(ax + i * step, ay + ah);
    ctx.stroke();
  }
  for (let j = 1; j < 8; j++) {
    ctx.beginPath();
    ctx.moveTo(ax, ay + j * (ah / 8));
    ctx.lineTo(ax + aw, ay + j * (ah / 8));
    ctx.stroke();
  }

  // Vong tron vang dong / primary
  ctx.strokeStyle = pal.primary;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.22, 0, Math.PI * 2);
  ctx.stroke();

  // Hinh khoi dac trung theo chi so sach
  const variant = idx % 6;
  if (variant === 0) {
    // Cau truc cay nhi phan / do thi
    ctx.fillStyle = pal.secondary;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.68, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 2;
    const pts = [
      [cx, cy - r * 0.52],
      [cx - r * 0.45, cy + r * 0.25],
      [cx + r * 0.45, cy + r * 0.25],
      [cx, cy + r * 0.05],
    ];
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    ctx.lineTo(pts[1][0], pts[1][1]);
    ctx.moveTo(pts[0][0], pts[0][1]);
    ctx.lineTo(pts[2][0], pts[2][1]);
    ctx.moveTo(pts[1][0], pts[1][1]);
    ctx.lineTo(pts[2][0], pts[2][1]);
    ctx.stroke();

    for (const [px, py] of pts) {
      ctx.fillStyle = pal.primary;
      ctx.beginPath();
      ctx.arc(px, py, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (variant === 1) {
    // Vom kien truc co dien & khoi lap phuong
    ctx.fillStyle = pal.primary;
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.1, r * 0.55, Math.PI, 0);
    ctx.lineTo(cx + r * 0.55, cy + r * 0.65);
    ctx.lineTo(cx - r * 0.55, cy + r * 0.65);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = pal.bg;
    ctx.beginPath();
    ctx.arc(cx, cy + r * 0.05, r * 0.32, Math.PI, 0);
    ctx.lineTo(cx + r * 0.32, cy + r * 0.66);
    ctx.lineTo(cx - r * 0.32, cy + r * 0.66);
    ctx.closePath();
    ctx.fill();
  } else if (variant === 2) {
    // Hinh thoi dong tam (Design Patterns)
    for (let k = 3; k >= 1; k--) {
      const s = r * 0.32 * k;
      ctx.fillStyle = k === 2 ? pal.primary : k === 3 ? pal.secondary : pal.bg;
      ctx.beginPath();
      ctx.moveTo(cx, cy - s);
      ctx.lineTo(cx + s, cy);
      ctx.lineTo(cx, cy + s);
      ctx.lineTo(cx - s, cy);
      ctx.closePath();
      ctx.fill();
    }
  } else if (variant === 3) {
    // Vong nguyet thuc & duong chan troi (Clean Architecture)
    ctx.fillStyle = pal.primary;
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.08, r * 0.58, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = pal.bg;
    ctx.beginPath();
    ctx.arc(cx + r * 0.22, cy - r * 0.18, r * 0.44, 0, Math.PI * 2);
    ctx.fill();
  } else if (variant === 4) {
    // Tam giac nghe thuat & mat troi
    ctx.fillStyle = pal.secondary;
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.25, r * 0.42, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = pal.primary;
    ctx.beginPath();
    ctx.moveTo(ax + aw * 0.12, ay + ah * 0.78);
    ctx.lineTo(cx, cy - r * 0.25);
    ctx.lineTo(ax + aw * 0.88, ay + ah * 0.78);
    ctx.closePath();
    ctx.fill();
  } else {
    // La ban & sao 8 canh
    ctx.strokeStyle = pal.primary;
    ctx.lineWidth = 2.5;
    for (let a = 0; a < 4; a++) {
      const ang = (a * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(cx - Math.cos(ang) * r * 0.78, cy - Math.sin(ang) * r * 0.78);
      ctx.lineTo(cx + Math.cos(ang) * r * 0.78, cy + Math.sin(ang) * r * 0.78);
      ctx.stroke();
    }
    ctx.fillStyle = pal.secondary;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.34, 0, Math.PI * 2);
    ctx.fill();
  }

  // Dai bang ten tac gia o chan khung tranh
  ctx.fillStyle = 'rgba(12, 13, 18, 0.88)';
  ctx.fillRect(ax, ay + ah * 0.79, aw, ah * 0.21);

  ctx.strokeStyle = pal.primary;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(ax, ay + ah * 0.79);
  ctx.lineTo(ax + aw, ay + ah * 0.79);
  ctx.stroke();

  ctx.restore();
}

export function getBookArt(book) {
  if (!book || !book.maSach) {
    return { coverUrl: '', spineUrl: '' };
  }
  const cacheKey = `${book.maSach}|${book.tenSach}|${book.viTri}`;
  if (artCache.has(cacheKey)) {
    return artCache.get(cacheKey);
  }

  const idx = getBookIndex(book.maSach);
  const pal = BOOK_PALETTES[idx % BOOK_PALETTES.length];
  const displayTitle = getDisplayTitle(book);
  const displayGenre = getDisplayGenre(book.theLoai);

  // 1. Tao Canvas Bia Sach (Cover: 474 x 900 - dung ty le leon-vasari-vhs.html)
  const cw = 474;
  const ch = 900;
  const coverCanvas = document.createElement('canvas');
  coverCanvas.width = cw;
  coverCanvas.height = ch;
  const cctx = coverCanvas.getContext('2d');

  // Nen giay co dien sang trong
  cctx.fillStyle = pal.paper;
  cctx.fillRect(0, 0, cw, ch);

  // Vien khung doi
  cctx.strokeStyle = 'rgba(20, 20, 20, 0.42)';
  cctx.lineWidth = 3;
  cctx.strokeRect(10, 10, cw - 20, ch - 20);

  // Header: AURELIA LIBRARY EDITION
  cctx.fillStyle = '#141414';
  cctx.font = '600 14px "Inter Tight", "Be Vietnam Pro", sans-serif';
  cctx.textAlign = 'center';
  cctx.fillText(`AURELIA LIBRARY · ${displayGenre.toUpperCase()}`, cw * 0.5, 52);

  // Duong ke ngang
  cctx.fillStyle = '#141414';
  cctx.fillRect(cw * 0.08, 68, cw * 0.84, 1.8);

  // Tieu de sach (Serif)
  cctx.fillStyle = '#141414';
  cctx.font = '600 33px "Playfair Display", "Newsreader", Georgia, serif';
  const titleLines = wrapTextLines(cctx, displayTitle, cw * 0.82);
  let ty = titleLines.length === 1 ? 142 : titleLines.length === 2 ? 124 : 112;
  const lineH = 38;
  for (const line of titleLines) {
    cctx.fillText(line, cw * 0.5, ty);
    ty += lineH;
  }

  // Khung tranh Silkscreen o giua
  const ax = cw * 0.08;
  const ay = 238;
  const aw = cw * 0.84;
  const ah = 520;
  drawCenterMotif(cctx, idx, ax, ay, aw, ah, pal);

  // Ten tac gia trong dai den cuoi khung tranh
  cctx.fillStyle = pal.primary;
  cctx.font = '600 13px "Inter Tight", sans-serif';
  cctx.textAlign = 'center';
  cctx.fillText('TÁC GIẢ / AUTHOR', cw * 0.5, ay + ah * 0.865);

  cctx.fillStyle = '#F5EFE6';
  cctx.font = '600 22px "Playfair Display", Georgia, serif';
  cctx.fillText(book.tacGia || 'Aurelia Press', cw * 0.5, ay + ah * 0.945);

  // Footer: Nam XB + Vi tri Ke + Khung Ma sach BKxxx
  cctx.fillStyle = '#141414';
  cctx.font = '600 16px "JetBrains Mono", monospace';
  cctx.textAlign = 'left';
  cctx.fillText(`${book.namXB} · KỆ ${book.viTri}`, ax, 825);

  // Tem ma sach BKxxx dong khung
  const bw = 96;
  const bh = 36;
  cctx.strokeStyle = '#141414';
  cctx.lineWidth = 2.2;
  cctx.strokeRect(ax + aw - bw, 799, bw, bh);
  cctx.textAlign = 'center';
  cctx.font = '700 16px "JetBrains Mono", monospace';
  cctx.fillText(book.maSach, ax + aw - bw * 0.5, 823);

  // 2. Tao Canvas Gay Sach (Spine: 160 x 900 - dung ty le .face.sp)
  const sw = 160;
  const sh = 900;
  const spineCanvas = document.createElement('canvas');
  spineCanvas.width = sw;
  spineCanvas.height = sh;
  const sctx = spineCanvas.getContext('2d');

  // Nen gay sach
  sctx.fillStyle = pal.paper;
  sctx.fillRect(0, 0, sw, sh);

  // Vien gay sach
  sctx.strokeStyle = 'rgba(20, 20, 20, 0.35)';
  sctx.lineWidth = 3;
  sctx.strokeRect(2, 2, sw - 4, sh - 4);

  // O mau trang tri dinh gay
  const spad = sw * 0.14;
  sctx.fillStyle = pal.bg;
  sctx.fillRect(spad, 28, sw - spad * 2, 108);

  sctx.fillStyle = pal.primary;
  sctx.beginPath();
  sctx.arc(sw * 0.5, 82, sw * 0.22, 0, Math.PI * 2);
  sctx.fill();

  // Tua sach xoay doc tren gay sach
  sctx.save();
  sctx.translate(sw * 0.5, sh * 0.48);
  sctx.rotate(Math.PI / 2);
  sctx.fillStyle = '#141414';
  sctx.font = '600 28px "Playfair Display", "Newsreader", Georgia, serif';
  sctx.textAlign = 'center';
  sctx.textBaseline = 'middle';
  const shortSpineTitle =
    displayTitle.length > 30 ? `${displayTitle.slice(0, 28)}…` : displayTitle;
  sctx.fillText(shortSpineTitle.toUpperCase(), 0, 0);
  sctx.restore();

  // Vi tri ke + Ma sach BKxxx o chan gay
  sctx.fillStyle = '#141414';
  sctx.font = '700 17px "JetBrains Mono", monospace';
  sctx.textAlign = 'center';
  sctx.fillText(book.viTri || 'A1-T1', sw * 0.5, 790);

  sctx.strokeStyle = '#141414';
  sctx.lineWidth = 2.2;
  sctx.strokeRect(sw * 0.16, 812, sw * 0.68, 42);
  sctx.font = '700 18px "JetBrains Mono", monospace';
  sctx.fillText(book.maSach, sw * 0.5, 839);

  const result = {
    coverUrl: coverCanvas.toDataURL('image/png'),
    spineUrl: spineCanvas.toDataURL('image/png'),
    palette: pal,
  };
  artCache.set(cacheKey, result);
  return result;
}
