import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { execFile } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const EXE_PATH = path.join(ROOT_DIR, 'LibraryManagement.exe');

const MIME_TYPES = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
};

// Goi lenh BLL truc tiep qua LibraryManagement.exe --api ... (ho tro truyen du lieu lon qua stdin)
function runCppBll(args = [], stdinData = null) {
  const sanitized = args.map((a) => String(a ?? '').replace(/[\r\n]/g, ' '));
  return new Promise((resolve, reject) => {
    const child = execFile(
      EXE_PATH,
      ['--api', ...sanitized],
      { cwd: ROOT_DIR, timeout: 20000, maxBuffer: 30 * 1024 * 1024, windowsHide: true },
      (error, stdout, stderr) => {
        const output = String(stdout || '').trim();
        if (error && !output.startsWith('ERR|') && !output.startsWith('OK|')) {
          return reject(new Error(stderr || error.message || 'Loi goi C++ BLL'));
        }
        resolve(output);
      }
    );
    if (stdinData !== null && child.stdin) {
      child.stdin.write(String(stdinData));
      child.stdin.end();
    }
  });
}

// Bo nho dem anh nhi phan lay tu LibraryManagement.exe --api get-image de tranh goi lap tien trinh
const imageBufferCache = new Map();

// Phan tich 1 dong Sach (11 truong)
function parseBookLine(parts) {
  return {
    maSach: parts[0] || '',
    tenSach: parts[1] || '',
    tacGia: parts[2] || '',
    theLoai: parts[3] || '',
    namXB: parseInt(parts[4] || '0', 10),
    tongSoLuong: parseInt(parts[5] || '0', 10),
    soLuongHienCo: parseInt(parts[6] || '0', 10),
    viTri: parts[7] || 'A1-T1',
    anhBia: parts[8] || 'data/images/covers/default_cover.png',
    anhGay: parts[9] || 'data/images/spines/default_spine.png',
    soLuotMuon: parseInt(parts[10] || '0', 10),
  };
}

// Phan tich 1 dong NguoiDung (khong tra matKhau ve trinh duyet de bao mat)
function parseUserLine(parts) {
  const vaiTro = parts[4] || 'READER';
  return {
    maND: parts[0] || '',
    hoTen: parts[1] || '',
    soDienThoai: parts[2] || '',
    vaiTro,
    caTruc: vaiTro === 'ADMIN' ? parts[5] || 'Ca Sang' : '',
  };
}

// Phan tich 1 dong GiaoDich (kem soNgayTre do DateUtils::diffDays cua C++ tinh)
function parseTransLine(parts) {
  return {
    maGD: parts[0] || '',
    maDocGia: parts[1] || '',
    maSach: parts[2] || '',
    ngayMuon: parts[3] || '',
    hanTra: parts[4] || '',
    ngayTraThucTe: parts[5] || 'CHUA_TRA',
    trangThai: parts[6] || 'DANG_MUON',
    soNgayTre: parseInt(parts[7] || '0', 10),
  };
}

// Phan tich ket qua tu lenh `state`
function parseStateOutput(raw) {
  const lines = raw.split(/\r?\n/).filter(Boolean);
  const state = {
    config: {
      maxBorrowDays: 14,
      hashTableSize: 101,
      minYear: 1900,
      maxYear: 2026,
      undoCount: 0,
    },
    searchMode: 'ALL',
    topBooks: [],
    books: [],
    users: [],
    transactions: [],
    waitQueue: [],
    historyStack: [],
  };

  for (const line of lines) {
    const segs = line.split('|');
    const tag = segs[0];
    const rest = segs.slice(1);

    if (tag === 'CONFIG') {
      state.config = {
        maxBorrowDays: parseInt(rest[0] || '14', 10),
        hashTableSize: parseInt(rest[1] || '101', 10),
        minYear: parseInt(rest[2] || '1900', 10),
        maxYear: parseInt(rest[3] || '2026', 10),
        undoCount: parseInt(rest[4] || '0', 10),
      };
    } else if (tag === 'SEARCH_MODE') {
      state.searchMode = rest[0] || 'ALL';
    } else if (tag === 'TOPBOOK') {
      state.topBooks.push(parseBookLine(rest));
    } else if (tag === 'BOOK') {
      state.books.push(parseBookLine(rest));
    } else if (tag === 'USER') {
      state.users.push(parseUserLine(rest));
    } else if (tag === 'TRANS') {
      state.transactions.push(parseTransLine(rest));
    } else if (tag === 'QUEUE') {
      state.waitQueue.push({
        maDocGia: rest[0] || '',
        maSach: rest[1] || '',
        ngayDangKy: rest[2] || '',
      });
    } else if (tag === 'HISTORY') {
      state.historyStack.push({
        maLog: rest[0] || '',
        loaiGiaoDich: rest[1] || '',
        maSach: rest[2] || '',
        maDocGia: rest[3] || '',
        ngayThucHien: rest[4] || '',
      });
    }
  }
  return state;
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });
}

function extractError(raw, fallbackMsg) {
  return raw && raw.startsWith('ERR|') ? raw.slice(4) : fallbackMsg;
}

function aureliaCppBridgePlugin() {
  return {
    name: 'aurelia-cpp-bridge',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url) return next();

        // Phuc vu anh bia (anhBia) va anh gay (anhGay) THONG QUA main.cpp (--api get-image)
        if (req.method === 'GET' && req.url.startsWith('/data/images/')) {
          const urlObj = new URL(req.url, 'http://localhost');
          const relPath = decodeURIComponent(urlObj.pathname.replace(/^\/+/, '')).replace(/\\/g, '/');
          const ext = path.extname(relPath).toLowerCase();

          try {
            let imgBuf = imageBufferCache.get(relPath);
            if (!imgBuf) {
              const raw = await runCppBll(['get-image', relPath]);
              if (raw.startsWith('OK|IMAGE_B64|')) {
                const b64 = raw.slice('OK|IMAGE_B64|'.length).trim();
                imgBuf = Buffer.from(b64, 'base64');
                imageBufferCache.set(relPath, imgBuf);
              }
            }
            if (imgBuf) {
              res.statusCode = 200;
              res.setHeader('Content-Type', MIME_TYPES[ext] || 'application/octet-stream');
              res.setHeader('Cache-Control', 'public, max-age=300');
              res.end(imgBuf);
              return;
            }
          } catch {
            // fallback 404 below
          }
          res.statusCode = 404;
          res.end('Image not found');
          return;
        }

        if (!req.url.startsWith('/api/')) {
          return next();
        }

        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        const urlObj = new URL(req.url, 'http://localhost');
        const pathname = urlObj.pathname;

        try {
          // 1. GET /api/state?sort=0&q=&scope=title&reverse=0
          if (req.method === 'GET' && pathname === '/api/state') {
            const sort = urlObj.searchParams.get('sort') || '0';
            const q = (urlObj.searchParams.get('q') || '').trim();
            const scope = (urlObj.searchParams.get('scope') || 'title').trim();
            const reverse = urlObj.searchParams.get('reverse') === '1' ? '1' : '0';
            const args = ['state', sort, q || '__ALL__', scope || 'title', reverse];
            const raw = await runCppBll(args);
            const data = parseStateOutput(raw);
            res.statusCode = 200;
            res.end(JSON.stringify({ ok: true, ...data }));
            return;
          }

          // 2. POST /api/login (ReaderService::authenticate)
          if (req.method === 'POST' && pathname === '/api/login') {
            const { maND, matKhau } = await readJsonBody(req);
            const raw = await runCppBll(['login', maND || '', matKhau || '']);
            if (raw.startsWith('OK|')) {
              const user = parseUserLine(raw.slice(3).split('|'));
              res.statusCode = 200;
              res.end(JSON.stringify({ ok: true, user }));
            } else {
              res.statusCode = 401;
              res.end(JSON.stringify({ ok: false, error: extractError(raw, 'Đăng nhập thất bại!') }));
            }
            return;
          }

          // 3. POST /api/borrow (BorrowService::borrowBook)
          if (req.method === 'POST' && pathname === '/api/borrow') {
            const { maDocGia, maSach, ngayMuon, hanTra } = await readJsonBody(req);
            const args = [
              'borrow',
              (maDocGia || '').trim(),
              (maSach || '').trim(),
              (ngayMuon || '').trim(),
              (hanTra || '').trim(),
            ];
            const raw = await runCppBll(args);
            if (raw.startsWith('OK|BORROWED|')) {
              const gd = parseTransLine(raw.slice('OK|BORROWED|'.length).split('|'));
              res.statusCode = 200;
              res.end(JSON.stringify({
                ok: true,
                mode: 'BORROWED',
                transaction: gd,
                message: `Mượn sách ${gd.maSach} thành công! Mã phiếu: ${gd.maGD} (Hạn trả: ${gd.hanTra})`,
              }));
            } else if (raw.startsWith('OK|QUEUED|')) {
              const parts = raw.slice('OK|QUEUED|'.length).split('|');
              res.statusCode = 200;
              res.end(JSON.stringify({
                ok: true,
                mode: 'QUEUED',
                queueItem: { maDocGia: parts[0], maSach: parts[1], ngayDangKy: parts[2] },
                message: `Sách ${parts[1] || maSach} hiện đã hết trên kệ. Đã đưa độc giả ${parts[0] || maDocGia} vào danh sách đặt chờ!`,
              }));
            } else {
              res.statusCode = 400;
              res.end(JSON.stringify({ ok: false, error: extractError(raw, 'Không thể mượn sách!') }));
            }
            return;
          }

          // 4. POST /api/return (BorrowService::returnBook)
          if (req.method === 'POST' && pathname === '/api/return') {
            const { maGD, ngayTra } = await readJsonBody(req);
            const args = ['return', maGD || ''];
            if (ngayTra) args.push(ngayTra);
            const raw = await runCppBll(args);
            if (raw.startsWith('OK|RETURNED|')) {
              const parts = raw.slice('OK|RETURNED|'.length).split('|');
              const overdueDays = parseInt(parts[1] || '0', 10);
              res.statusCode = 200;
              res.end(JSON.stringify({
                ok: true,
                maGD: parts[0],
                soNgayTre: overdueDays,
                message: overdueDays > 0
                  ? `Trả sách thành công (Phiếu ${parts[0]}, trễ hạn ${overdueDays} ngày)!`
                  : `Trả sách đúng hạn thành công (Phiếu ${parts[0]})!`,
              }));
            } else {
              res.statusCode = 400;
              res.end(JSON.stringify({ ok: false, error: extractError(raw, 'Không thể trả sách!') }));
            }
            return;
          }

          // 4a. POST /api/waitlist/approve (BorrowService::approveWaitlistRequest - SCR-A3)
          if (req.method === 'POST' && pathname === '/api/waitlist/approve') {
            const { maDocGia, maSach, ngayMuon, hanTra } = await readJsonBody(req);
            const args = [
              'approve-waitlist',
              (maDocGia || '').trim(),
              (maSach || '').trim(),
              (ngayMuon || '').trim(),
              (hanTra || '').trim(),
            ];
            const raw = await runCppBll(args);
            if (raw.startsWith('OK|WAITLIST_APPROVED|')) {
              const gd = parseTransLine(raw.slice('OK|WAITLIST_APPROVED|'.length).split('|'));
              res.statusCode = 200;
              res.end(JSON.stringify({
                ok: true,
                transaction: gd,
                message: `Đã xác nhận cho độc giả ${gd.maDocGia} mượn sách ${gd.maSach}! Mã phiếu: ${gd.maGD} (Hạn trả: ${gd.hanTra})`,
              }));
            } else {
              res.statusCode = 400;
              res.end(JSON.stringify({ ok: false, error: extractError(raw, 'Không thể xác nhận cho mượn từ danh sách chờ!') }));
            }
            return;
          }

          // 4b. GET /api/borrow/search?readerId=RD001&scope=ticket|bookId|bookTitle&q=... (BorrowService::searchActiveBorrows* - SCR-R2)
          if (req.method === 'GET' && pathname === '/api/borrow/search') {
            const readerId = (urlObj.searchParams.get('readerId') || '').trim();
            const scope = (urlObj.searchParams.get('scope') || 'ticket').trim();
            const q = (urlObj.searchParams.get('q') || '').trim();
            const raw = await runCppBll(['search-reader-borrows', readerId, scope, q || '__ALL__']);
            if (raw.startsWith('ERR|')) {
              res.statusCode = 400;
              res.end(JSON.stringify({ ok: false, error: extractError(raw, 'Không thể tìm kiếm phiếu mượn!') }));
              return;
            }
            const lines = raw.split(/\r?\n/).filter(Boolean);
            let searchMode = 'ALL';
            const transactions = [];
            for (const line of lines) {
              const segs = line.split('|');
              if (segs[0] === 'SEARCH_MODE') {
                searchMode = segs[1] || 'ALL';
              } else if (segs[0] === 'TRANS') {
                transactions.push(parseTransLine(segs.slice(1)));
              }
            }
            res.statusCode = 200;
            res.end(JSON.stringify({ ok: true, searchMode, transactions }));
            return;
          }

          // 5. GET /api/lookup?code=BK001 (hoac RD001, AD001, GD001)
          if (req.method === 'GET' && pathname === '/api/lookup') {
            const code = (urlObj.searchParams.get('code') || '').trim();
            const raw = await runCppBll(['lookup', code]);
            if (raw.startsWith('OK|BOOK|')) {
              const book = parseBookLine(raw.slice('OK|BOOK|'.length).split('|'));
              res.statusCode = 200;
              res.end(JSON.stringify({ ok: true, type: 'BOOK', book }));
            } else if (raw.startsWith('OK|USER|')) {
              const user = parseUserLine(raw.slice('OK|USER|'.length).split('|'));
              res.statusCode = 200;
              res.end(JSON.stringify({ ok: true, type: 'USER', user }));
            } else if (raw.startsWith('OK|TRANS|')) {
              const transaction = parseTransLine(raw.slice('OK|TRANS|'.length).split('|'));
              res.statusCode = 200;
              res.end(JSON.stringify({ ok: true, type: 'TRANS', transaction }));
            } else {
              res.statusCode = 404;
              res.end(JSON.stringify({ ok: false, error: extractError(raw, 'Không tìm thấy mã tra cứu!') }));
            }
            return;
          }

          // 6. POST /api/book/add (BookService::addBook - SCR-A1)
          if (req.method === 'POST' && pathname === '/api/book/add') {
            const b = await readJsonBody(req);
            const raw = await runCppBll([
              'add-book',
              b.maSach || '',
              b.tenSach || '',
              b.tacGia || '',
              b.theLoai || '',
              b.namXB ?? 2024,
              b.tongSoLuong ?? 1,
              b.soLuongHienCo ?? b.tongSoLuong ?? 1,
              b.viTri || 'A1-T1',
              b.anhBia || '',
              b.anhGay || '',
            ]);
            if (raw.startsWith('OK|ADDED|')) {
              res.statusCode = 200;
              res.end(JSON.stringify({ ok: true, message: `Đã thêm sách mới ${b.maSach} vào kho!` }));
            } else {
              res.statusCode = 400;
              res.end(JSON.stringify({ ok: false, error: extractError(raw, 'Không thể thêm sách!') }));
            }
            return;
          }

          // 7. POST /api/book/update (BookService::updateBook - SCR-A1)
          if (req.method === 'POST' && pathname === '/api/book/update') {
            const b = await readJsonBody(req);
            const raw = await runCppBll([
              'update-book',
              b.maSach || '',
              b.tenSach || '',
              b.tacGia || '',
              b.theLoai || '',
              b.namXB ?? 2024,
              b.tongSoLuong ?? 1,
              b.soLuongHienCo ?? 1,
              b.viTri || 'A1-T1',
              b.anhBia || '',
              b.anhGay || '',
            ]);
            if (raw.startsWith('OK|UPDATED|')) {
              res.statusCode = 200;
              res.end(JSON.stringify({ ok: true, message: `Đã cập nhật thông tin sách ${b.maSach}!` }));
            } else {
              res.statusCode = 400;
              res.end(JSON.stringify({ ok: false, error: extractError(raw, 'Không thể cập nhật sách!') }));
            }
            return;
          }

          // 8. POST /api/book/delete (BookService::deleteBook - SCR-A1)
          if (req.method === 'POST' && pathname === '/api/book/delete') {
            const { maSach } = await readJsonBody(req);
            const raw = await runCppBll(['delete-book', maSach || '']);
            if (raw.startsWith('OK|DELETED|')) {
              res.statusCode = 200;
              res.end(JSON.stringify({ ok: true, maSach, message: `Đã xóa sách ${maSach} khỏi kho!` }));
            } else {
              res.statusCode = 400;
              res.end(JSON.stringify({ ok: false, error: extractError(raw, 'Không thể xóa sách!') }));
            }
            return;
          }

          // 9. POST /api/book/undo (BookService::undoLastAction - SCR-A1)
          if (req.method === 'POST' && pathname === '/api/book/undo') {
            const raw = await runCppBll(['undo-book']);
            if (raw.startsWith('OK|UNDONE|')) {
              res.statusCode = 200;
              res.end(JSON.stringify({ ok: true, message: 'Đã hoàn tác thao tác kho sách gần nhất!' }));
            } else {
              res.statusCode = 400;
              res.end(JSON.stringify({ ok: false, error: extractError(raw, 'Không có thao tác nào để hoàn tác!') }));
            }
            return;
          }

          // 10. POST /api/reader/add (ReaderService::addReader - SCR-A2)
          if (req.method === 'POST' && pathname === '/api/reader/add') {
            const u = await readJsonBody(req);
            const role = u.vaiTro || 'READER';
            const extra = role === 'ADMIN' ? (u.caTruc || 'Ca Sang') : '';
            const raw = await runCppBll([
              'add-reader',
              role,
              u.maND || '',
              u.hoTen || '',
              u.soDienThoai || '',
              u.matKhau || 'pass123',
              extra,
            ]);
            if (raw.startsWith('OK|USER_ADDED|')) {
              res.statusCode = 200;
              res.end(JSON.stringify({ ok: true, message: `Đã thêm tài khoản ${u.maND} thành công!` }));
            } else {
              res.statusCode = 400;
              res.end(JSON.stringify({ ok: false, error: extractError(raw, 'Không thể thêm người dùng!') }));
            }
            return;
          }

          // 11. POST /api/reader/update (ReaderService::updateReader - SCR-A2)
          if (req.method === 'POST' && pathname === '/api/reader/update') {
            const u = await readJsonBody(req);
            const role = u.vaiTro || 'READER';
            const extra = role === 'ADMIN' ? (u.caTruc || 'Ca Sang') : '';
            const passArg = u.matKhau && String(u.matKhau).trim() !== '' ? String(u.matKhau).trim() : '__KEEP__';
            const raw = await runCppBll([
              'update-reader',
              role,
              u.maND || '',
              u.hoTen || '',
              u.soDienThoai || '',
              passArg,
              extra,
            ]);
            if (raw.startsWith('OK|USER_UPDATED|')) {
              res.statusCode = 200;
              res.end(JSON.stringify({ ok: true, message: `Đã cập nhật tài khoản ${u.maND}!` }));
            } else {
              res.statusCode = 400;
              res.end(JSON.stringify({ ok: false, error: extractError(raw, 'Không thể cập nhật người dùng!') }));
            }
            return;
          }

          // 12. POST /api/reader/delete (ReaderService::deleteReader - SCR-A2)
          if (req.method === 'POST' && pathname === '/api/reader/delete') {
            const { maND } = await readJsonBody(req);
            const raw = await runCppBll(['delete-reader', maND || '']);
            if (raw.startsWith('OK|USER_DELETED|')) {
              res.statusCode = 200;
              res.end(JSON.stringify({ ok: true, message: `Đã xóa tài khoản ${maND}!` }));
            } else {
              res.statusCode = 400;
              res.end(JSON.stringify({ ok: false, error: extractError(raw, 'Không thể xóa tài khoản!') }));
            }
            return;
          }

          // 12b. GET /api/reader/search?scope=id&q=... (ReaderService::searchBy* - SCR-A2)
          if (req.method === 'GET' && pathname === '/api/reader/search') {
            const scope = (urlObj.searchParams.get('scope') || 'id').trim();
            const q = (urlObj.searchParams.get('q') || '').trim();
            const raw = await runCppBll(['search-readers', scope, q || '__ALL__']);
            const lines = raw.split(/\r?\n/).filter(Boolean);
            let searchMode = 'ALL';
            const users = [];
            for (const line of lines) {
              const segs = line.split('|');
              if (segs[0] === 'SEARCH_MODE') {
                searchMode = segs[1] || 'ALL';
              } else if (segs[0] === 'USER') {
                users.push(parseUserLine(segs.slice(1)));
              }
            }
            res.statusCode = 200;
            res.end(JSON.stringify({ ok: true, searchMode, users }));
            return;
          }

          // 13. POST /api/reader/profile (ReaderService::updateProfile - SCR-R2)
          if (req.method === 'POST' && pathname === '/api/reader/profile') {
            const { maND, hoTen, soDienThoai } = await readJsonBody(req);
            const raw = await runCppBll(['update-profile', maND || '', hoTen || '', soDienThoai || '']);
            if (raw.startsWith('OK|PROFILE_UPDATED|')) {
              const user = parseUserLine(raw.slice('OK|PROFILE_UPDATED|'.length).split('|'));
              res.statusCode = 200;
              res.end(JSON.stringify({ ok: true, user, message: 'Đã cập nhật hồ sơ cá nhân thành công!' }));
            } else {
              res.statusCode = 400;
              res.end(JSON.stringify({ ok: false, error: extractError(raw, 'Không thể cập nhật hồ sơ!') }));
            }
            return;
          }

          // 15. POST /api/reader/password (ReaderService::changePassword - SCR-R2)
          if (req.method === 'POST' && pathname === '/api/reader/password') {
            const { maND, oldPass, newPass } = await readJsonBody(req);
            const raw = await runCppBll(['change-password', maND || '', oldPass || '', newPass || '']);
            if (raw.startsWith('OK|PASSWORD_CHANGED|')) {
              res.statusCode = 200;
              res.end(JSON.stringify({ ok: true, message: 'Đổi mật khẩu thành công!' }));
            } else {
              res.statusCode = 400;
              res.end(JSON.stringify({ ok: false, error: extractError(raw, 'Không thể đổi mật khẩu!') }));
            }
            return;
          }

          // 15. POST /api/system/config (ConfigManager - SCR-A4: 4 tham so)
          if (req.method === 'POST' && pathname === '/api/system/config') {
            const { maxBorrowDays, minYear, maxYear, hashTableSize } = await readJsonBody(req);
            const raw = await runCppBll([
              'update-config',
              String(maxBorrowDays ?? 14),
              String(minYear ?? 1900),
              String(maxYear ?? 2026),
              String(hashTableSize ?? 101),
            ]);
            if (raw.startsWith('OK|CONFIG_UPDATED|')) {
              res.statusCode = 200;
              res.end(JSON.stringify({ ok: true, message: 'Đã lưu cấu hình hệ thống thành công!' }));
            } else {
              res.statusCode = 400;
              res.end(JSON.stringify({ ok: false, error: extractError(raw, 'Không thể cập nhật cấu hình!') }));
            }
            return;
          }

          // 18. GET /api/system/logs (FileLogger::readRecentLogs - SCR-A4)
          if (req.method === 'GET' && pathname === '/api/system/logs') {
            const raw = await runCppBll(['logs', '60']);
            let logText = raw;
            if (raw.includes('LOGS_BEGIN') && raw.includes('LOGS_END')) {
              const s = raw.indexOf('LOGS_BEGIN') + 'LOGS_BEGIN'.length;
              const e = raw.lastIndexOf('LOGS_END');
              logText = raw.slice(s, e).trim();
            }
            const lines = logText.split(/\r?\n/).filter(Boolean);
            res.statusCode = 200;
            res.end(JSON.stringify({ ok: true, logs: lines }));
            return;
          }

          // 19. POST /api/book/upload-image (BookService::saveBookImage -> BookRepository::saveImageFile)
          if (req.method === 'POST' && pathname === '/api/book/upload-image') {
            const { kind, fileName, dataBase64 } = await readJsonBody(req);
            const raw = await runCppBll(
              ['save-book-image', kind || '', fileName || ''],
              dataBase64 || ''
            );
            if (raw.startsWith('OK|IMAGE_SAVED|')) {
              const savedPath = raw.slice('OK|IMAGE_SAVED|'.length).trim();
              imageBufferCache.delete(savedPath);
              res.statusCode = 200;
              res.end(JSON.stringify({ ok: true, path: savedPath }));
            } else {
              res.statusCode = 400;
              res.end(JSON.stringify({ ok: false, error: extractError(raw, 'Không thể lưu file ảnh!') }));
            }
            return;
          }

          res.statusCode = 404;
          res.end(JSON.stringify({ ok: false, error: 'Endpoint API không tồn tại' }));
        } catch (err) {
          res.statusCode = 500;
          res.end(JSON.stringify({ ok: false, error: err.message || 'Lỗi kết nối đến máy chủ hệ thống' }));
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), aureliaCppBridgePlugin()],
  server: {
    port: 5173,
  },
});
