import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { execFile } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const EXE_PATH = path.join(ROOT_DIR, 'LibraryManagement.exe');

// Ham goi truc tiep file thuc thi C++ LibraryManagement.exe --api ...
function runCppApi(args = []) {
  return new Promise((resolve, reject) => {
    execFile(
      EXE_PATH,
      ['--api', ...args.map((a) => String(a ?? ''))],
      { cwd: ROOT_DIR, timeout: 10000, windowsHide: true },
      (error, stdout, stderr) => {
        const output = String(stdout || '').trim();
        if (error && !output.startsWith('ERR|') && !output.startsWith('OK|')) {
          return reject(new Error(stderr || error.message || 'Loi goi C++ Backend'));
        }
        resolve(output);
      }
    );
  });
}

// Ham phan tich 1 dong Sach (11 truong ngan cach boi '|')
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

// Ham phan tich 1 dong NguoiDung (ThuThu hoac DocGia)
function parseUserLine(parts) {
  const vaiTro = parts[4] || 'READER';
  return {
    maND: parts[0] || '',
    hoTen: parts[1] || '',
    soDienThoai: parts[2] || '',
    matKhau: parts[3] || '',
    vaiTro,
    caTruc: vaiTro === 'ADMIN' ? parts[5] || 'Ca Sang' : '',
    tongTienPhat: vaiTro === 'READER' ? parseFloat(parts[5] || '0') : 0,
  };
}

// Ham phan tich 1 dong GiaoDich
function parseTransLine(parts) {
  return {
    maGD: parts[0] || '',
    maDocGia: parts[1] || '',
    maSach: parts[2] || '',
    ngayMuon: parts[3] || '',
    hanTra: parts[4] || '',
    ngayTraThucTe: parts[5] || 'CHUA_TRA',
    trangThai: parts[6] || 'DANG_MUON',
    tienPhat: parseFloat(parts[7] || '0'),
  };
}

// Ham phan tich toan bo stdout tu lenh `--api state`
function parseStateOutput(raw) {
  const lines = raw.split(/\r?\n/).filter(Boolean);
  const state = {
    config: {
      finePerDay: 5000,
      maxBorrowDays: 14,
      hashTableSize: 101,
      minYear: 1900,
      maxYear: 2026,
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
        finePerDay: parseFloat(rest[0] || '5000'),
        maxBorrowDays: parseInt(rest[1] || '14', 10),
        hashTableSize: parseInt(rest[2] || '101', 10),
        minYear: parseInt(rest[3] || '1900', 10),
        maxYear: parseInt(rest[4] || '2026', 10),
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

// Doc JSON body tu request POST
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

// Vite Plugin lam Node Bridge ket noi React voi LibraryManagement.exe (C++)
function aureliaCppBridgePlugin() {
  return {
    name: 'aurelia-cpp-bridge',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url || !req.url.startsWith('/api/')) {
          return next();
        }

        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        const urlObj = new URL(req.url, 'http://localhost');
        const pathname = urlObj.pathname;

        try {
          // GET /api/state?sort=0&q=
          if (req.method === 'GET' && pathname === '/api/state') {
            const sort = urlObj.searchParams.get('sort') || '0';
            const q = urlObj.searchParams.get('q') || '';
            const args = ['state', sort];
            if (q.trim() !== '') {
              args.push(q.trim());
            }
            const raw = await runCppApi(args);
            const data = parseStateOutput(raw);
            res.statusCode = 200;
            res.end(JSON.stringify({ ok: true, ...data }));
            return;
          }

          // POST /api/login
          if (req.method === 'POST' && pathname === '/api/login') {
            const { maND, matKhau } = await readJsonBody(req);
            const raw = await runCppApi(['login', maND || '', matKhau || '']);
            if (raw.startsWith('OK|')) {
              const user = parseUserLine(raw.slice(3).split('|'));
              res.statusCode = 200;
              res.end(JSON.stringify({ ok: true, user }));
            } else {
              const msg = raw.startsWith('ERR|') ? raw.slice(4) : 'Dang nhap that bai!';
              res.statusCode = 401;
              res.end(JSON.stringify({ ok: false, error: msg }));
            }
            return;
          }

          // POST /api/borrow
          if (req.method === 'POST' && pathname === '/api/borrow') {
            const { maDocGia, maSach, ngayMuon } = await readJsonBody(req);
            const args = ['borrow', maDocGia || '', maSach || ''];
            if (ngayMuon) args.push(ngayMuon);
            const raw = await runCppApi(args);
            if (raw.startsWith('OK|BORROWED|')) {
              const gd = parseTransLine(raw.slice('OK|BORROWED|'.length).split('|'));
              res.statusCode = 200;
              res.end(JSON.stringify({
                ok: true,
                mode: 'BORROWED',
                transaction: gd,
                message: `Mượn sách ${maSach} thành công! Mã phiếu: ${gd.maGD} (Hạn trả: ${gd.hanTra})`,
              }));
            } else if (raw.startsWith('OK|QUEUED|')) {
              const parts = raw.slice('OK|QUEUED|'.length).split('|');
              res.statusCode = 200;
              res.end(JSON.stringify({
                ok: true,
                mode: 'QUEUED',
                queueItem: { maDocGia: parts[0], maSach: parts[1], ngayDangKy: parts[2] },
                message: `Sách ${maSach} hiện đã hết trên kệ. Đã đưa bạn vào Hàng đợi FIFO (waitQueue)!`,
              }));
            } else {
              const msg = raw.startsWith('ERR|') ? raw.slice(4) : 'Khong the thuc hien muon sach!';
              res.statusCode = 400;
              res.end(JSON.stringify({ ok: false, error: msg }));
            }
            return;
          }

          // POST /api/return
          if (req.method === 'POST' && pathname === '/api/return') {
            const { maGD, ngayTra } = await readJsonBody(req);
            const args = ['return', maGD || ''];
            if (ngayTra) args.push(ngayTra);
            const raw = await runCppApi(args);
            if (raw.startsWith('OK|RETURNED|')) {
              const parts = raw.slice('OK|RETURNED|'.length).split('|');
              const fine = parseFloat(parts[1] || '0');
              res.statusCode = 200;
              res.end(JSON.stringify({
                ok: true,
                maGD: parts[0],
                tienPhat: fine,
                message: fine > 0
                  ? `Trả sách thành công (Phiếu ${parts[0]}). Phát sinh tiền phạt trễ hạn: ${fine.toLocaleString('vi-VN')}đ`
                  : `Trả sách đúng hạn thành công (Phiếu ${parts[0]})!`,
              }));
            } else {
              const msg = raw.startsWith('ERR|') ? raw.slice(4) : 'Khong the tra sach!';
              res.statusCode = 400;
              res.end(JSON.stringify({ ok: false, error: msg }));
            }
            return;
          }

          // GET /api/lookup?code=BK001
          if (req.method === 'GET' && pathname === '/api/lookup') {
            const code = (urlObj.searchParams.get('code') || '').trim();
            const raw = await runCppApi(['lookup', code]);
            if (raw.startsWith('OK|BOOK|')) {
              const book = parseBookLine(raw.slice('OK|BOOK|'.length).split('|'));
              res.statusCode = 200;
              res.end(JSON.stringify({ ok: true, type: 'BOOK', book }));
            } else if (raw.startsWith('OK|TRANS|')) {
              const transaction = parseTransLine(raw.slice('OK|TRANS|'.length).split('|'));
              res.statusCode = 200;
              res.end(JSON.stringify({ ok: true, type: 'TRANS', transaction }));
            } else {
              const msg = raw.startsWith('ERR|') ? raw.slice(4) : 'Khong tim thay ma tra cuu!';
              res.statusCode = 404;
              res.end(JSON.stringify({ ok: false, error: msg }));
            }
            return;
          }

          // POST /api/book/delete
          if (req.method === 'POST' && pathname === '/api/book/delete') {
            const { maSach } = await readJsonBody(req);
            const raw = await runCppApi(['delete-book', maSach || '']);
            if (raw.startsWith('OK|DELETED|')) {
              res.statusCode = 200;
              res.end(JSON.stringify({ ok: true, maSach, message: `Đã xóa sách ${maSach} khỏi kho!` }));
            } else {
              const msg = raw.startsWith('ERR|') ? raw.slice(4) : 'Khong the xoa sach!';
              res.statusCode = 400;
              res.end(JSON.stringify({ ok: false, error: msg }));
            }
            return;
          }

          res.statusCode = 404;
          res.end(JSON.stringify({ ok: false, error: 'Endpoint API khong ton tai' }));
        } catch (err) {
          res.statusCode = 500;
          res.end(JSON.stringify({ ok: false, error: err.message || 'Loi ket noi C++ Bridge' }));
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
