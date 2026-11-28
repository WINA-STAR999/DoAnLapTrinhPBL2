import React, { useEffect, useRef, useState } from 'react';
import {
  getDisplayGenre,
  getDisplayTitle,
  resolveBookImageUrl,
} from '../utils/bookArtGenerator.js';

const DEFAULT_COVER_PATH = 'data/images/covers/default_cover.png';
const DEFAULT_SPINE_PATH = 'data/images/spines/default_spine.png';

function extractFileName(filePath, fallbackName) {
  const cleaned = String(filePath || '').trim().replace(/\\/g, '/');
  if (!cleaned) return fallbackName;
  const parts = cleaned.split('/');
  return parts[parts.length - 1] || fallbackName;
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Không thể đọc file ảnh đã chọn!'));
    reader.readAsDataURL(file);
  });
}

function getTodayDDMMYYYY() {
  const d = new Date();
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function getNextBookCode(books = []) {
  let maxId = 0;
  for (const b of books) {
    if (b.maSach && b.maSach.startsWith('BK')) {
      const n = parseInt(b.maSach.slice(2), 10);
      if (!Number.isNaN(n) && n > maxId) maxId = n;
    }
  }
  return `BK${String(maxId + 1).padStart(3, '0')}`;
}

function getNextUserCode(users = [], role = 'READER') {
  const prefix = role === 'ADMIN' ? 'AD' : 'RD';
  let maxId = 0;
  for (const u of users) {
    if (u.maND && u.maND.startsWith(prefix)) {
      const n = parseInt(u.maND.slice(2), 10);
      if (!Number.isNaN(n) && n > maxId) maxId = n;
    }
  }
  return `${prefix}${String(maxId + 1).padStart(3, '0')}`;
}

function formatAdminHistoryAction(loai) {
  switch (loai) {
    case 'MUON_SACH':
      return 'Mượn sách';
    case 'TRA_SACH_DUNG_HAN':
      return 'Trả sách đúng hạn';
    case 'TRA_SACH_TRE':
      return 'Trả sách quá hạn';
    case 'THEM_SACH':
      return 'Thêm sách';
    case 'SUA_SACH':
      return 'Cập nhật sách';
    case 'XOA_SACH':
      return 'Xóa sách';
    case 'UNDO_SACH':
      return 'Hoàn tác kho sách';
    default:
      return loai;
  }
}

export default function AdminPortalModal({
  isOpen,
  initialTab = 'books',
  editBookRequest = null,
  onClearEditBookRequest,
  onClose,
  config,
  books = [],
  users = [],
  transactions = [],
  waitQueue = [],
  historyStack = [],
  reverseTraversal = false,
  onToggleReverseTraversal,
  onRefreshState,
  showToast,
}) {
  const [activeTab, setActiveTab] = useState(initialTab); // 'books' | 'readers' | 'borrows' | 'system'
  const [busy, setBusy] = useState(false);
  const [lookupUserCode, setLookupUserCode] = useState('');
  const [lookedUpUser, setLookedUpUser] = useState(null);

  const createDefaultBookForm = (list = books) => ({
    maSach: getNextBookCode(list),
    tenSach: '',
    tacGia: '',
    theLoai: 'Cong Nghe Phan Mem',
    namXB: 2024,
    tongSoLuong: 10,
    soLuongHienCo: 10,
    viTri: 'A1-T1',
    anhBia: 'data/images/covers/default_cover.png',
    anhGay: 'data/images/spines/default_spine.png',
  });

  const createDefaultUserForm = (list = users, role = 'READER') => ({
    vaiTro: role,
    maND: getNextUserCode(list, role),
    hoTen: '',
    soDienThoai: '0912345678',
    matKhau: 'pass123',
    caTruc: 'Ca Sang',
    tongTienPhat: 0,
  });

  // Form SCR-A1: Them / Sua sach + File anh bia / anh gay duoc chon tu hop thoai
  const [editingBook, setEditingBook] = useState(false);
  const [bookForm, setBookForm] = useState(() => createDefaultBookForm(books));
  const [pendingCover, setPendingCover] = useState(null); // { fileName, dataUrl }
  const [pendingSpine, setPendingSpine] = useState(null); // { fileName, dataUrl }
  const coverInputRef = useRef(null);
  const spineInputRef = useRef(null);

  // Form SCR-A2: Them / Sua doc gia
  const [editingUser, setEditingUser] = useState(false);
  const [userForm, setUserForm] = useState(() => createDefaultUserForm(users, 'READER'));

  // Form SCR-A3: Lap phieu muon & Ngay tra
  const [borrowForm, setBorrowForm] = useState({
    maDocGia: 'RD001',
    maSach: 'BK001',
    ngayMuon: getTodayDDMMYYYY(),
  });
  const [customReturnDate, setCustomReturnDate] = useState(getTodayDDMMYYYY());

  // Form SCR-A4: Cau hinh & Log (Day du 5 tham so theo AppInterface.cpp)
  const [cfgForm, setCfgForm] = useState({
    finePerDay: config?.finePerDay ?? 5000,
    maxBorrowDays: config?.maxBorrowDays ?? 14,
    hashTableSize: config?.hashTableSize ?? 101,
    minYear: config?.minYear ?? 1900,
    maxYear: config?.maxYear ?? 2026,
  });
  const [systemLogs, setSystemLogs] = useState([]);

  useEffect(() => {
    if (isOpen && initialTab) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  // Neu mo tu nut "Chinh sua thong tin sach" trong BookDetailModal thi nap san sach can sua
  useEffect(() => {
    if (isOpen && editBookRequest) {
      setActiveTab('books');
      setEditingBook(true);
      setPendingCover(null);
      setPendingSpine(null);
      if (coverInputRef.current) coverInputRef.current.value = '';
      if (spineInputRef.current) spineInputRef.current.value = '';
      setBookForm({
        maSach: editBookRequest.maSach,
        tenSach: editBookRequest.tenSach,
        tacGia: editBookRequest.tacGia,
        theLoai: editBookRequest.theLoai,
        namXB: editBookRequest.namXB,
        tongSoLuong: editBookRequest.tongSoLuong,
        soLuongHienCo: editBookRequest.soLuongHienCo,
        viTri: editBookRequest.viTri,
        anhBia: editBookRequest.anhBia || DEFAULT_COVER_PATH,
        anhGay: editBookRequest.anhGay || DEFAULT_SPINE_PATH,
      });
      if (onClearEditBookRequest) {
        onClearEditBookRequest();
      }
    }
  }, [isOpen, editBookRequest, onClearEditBookRequest]);

  // Cap nhat ma goi y tiep theo khi danh sach sach hoac nguoi dung thay doi va khong dang o che do sua
  useEffect(() => {
    if (!editingBook) {
      setBookForm((prev) => ({ ...prev, maSach: getNextBookCode(books) }));
    }
  }, [books, editingBook]);

  useEffect(() => {
    if (!editingUser) {
      setUserForm((prev) => ({
        ...prev,
        maND: getNextUserCode(users, prev.vaiTro),
      }));
    }
  }, [users, editingUser]);

  useEffect(() => {
    if (config) {
      setCfgForm({
        finePerDay: config.finePerDay ?? 5000,
        maxBorrowDays: config.maxBorrowDays ?? 14,
        hashTableSize: config.hashTableSize ?? 101,
        minYear: config.minYear ?? 1900,
        maxYear: config.maxYear ?? 2026,
      });
    }
  }, [config]);

  const fetchLogs = async () => {
    try {
      const res = await fetch('/api/system/logs');
      const data = await res.json();
      if (data.ok) {
        setSystemLogs(data.logs || []);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (isOpen && activeTab === 'system') {
      fetchLogs();
    }
  }, [isOpen, activeTab]);

  if (!isOpen) return null;

  const displayedBooks = books;
  const readerList = users.filter((u) => u.vaiTro === 'READER');
  const activeTransactions = transactions.filter((t) => t.trangThai === 'DANG_MUON');

  const handleLookupUserById = async (e) => {
    e.preventDefault();
    const code = lookupUserCode.trim().toUpperCase();
    if (!code) return;
    try {
      const res = await fetch(`/api/lookup?code=${encodeURIComponent(code)}`);
      const data = await res.json();
      if (data.ok && data.type === 'USER' && data.user) {
        setLookedUpUser(data.user);
        showToast(
          `Đã tìm thấy tài khoản ${data.user.maND} — ${data.user.hoTen} (${data.user.vaiTro === 'ADMIN' ? 'Thủ thư' : 'Độc giả'})`,
          'success'
        );
      } else {
        setLookedUpUser(null);
        showToast(`Không tìm thấy người dùng với mã: ${code}`, 'warning');
      }
    } catch (err) {
      showToast(err.message || 'Lỗi tra cứu mã người dùng!', 'danger');
    }
  };

  // === SCR-A1: KHO SACH & HOAN TAC ===
  const handlePickImageFile = async (kind, e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      const dataUrl = await readFileAsDataUrl(file);
      if (kind === 'covers') {
        setPendingCover({ fileName: file.name, dataUrl });
      } else {
        setPendingSpine({ fileName: file.name, dataUrl });
      }
    } catch (err) {
      showToast(err.message || 'Không thể đọc file ảnh!', 'danger');
    }
  };

  const handleResetDefaultImage = (kind) => {
    if (kind === 'covers') {
      setPendingCover(null);
      if (coverInputRef.current) coverInputRef.current.value = '';
      setBookForm((prev) => ({ ...prev, anhBia: DEFAULT_COVER_PATH }));
    } else {
      setPendingSpine(null);
      if (spineInputRef.current) spineInputRef.current.value = '';
      setBookForm((prev) => ({ ...prev, anhGay: DEFAULT_SPINE_PATH }));
    }
  };

  const uploadImageThroughLayers = async (kind, pendingObj) => {
    const res = await fetch('/api/book/upload-image', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind,
        fileName: pendingObj.fileName,
        dataBase64: pendingObj.dataUrl,
      }),
    });
    const data = await res.json();
    if (!data.ok || !data.path) {
      throw new Error(data.error || 'Không thể lưu file ảnh vào kho dữ liệu!');
    }
    return data.path;
  };

  const handleBookSubmit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      let finalAnhBia = bookForm.anhBia || DEFAULT_COVER_PATH;
      let finalAnhGay = bookForm.anhGay || DEFAULT_SPINE_PATH;

      if (pendingCover) {
        finalAnhBia = await uploadImageThroughLayers('covers', pendingCover);
      }
      if (pendingSpine) {
        finalAnhGay = await uploadImageThroughLayers('spines', pendingSpine);
      }

      const endpoint = editingBook ? '/api/book/update' : '/api/book/add';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...bookForm,
          anhBia: finalAnhBia,
          anhGay: finalAnhGay,
          maSach: bookForm.maSach.trim().toUpperCase(),
          viTri: bookForm.viTri.trim().toUpperCase(),
          namXB: Number(bookForm.namXB),
          tongSoLuong: Number(bookForm.tongSoLuong),
          soLuongHienCo: Number(bookForm.soLuongHienCo),
        }),
      });
      const data = await res.json();
      if (!data.ok) {
        showToast(data.error || 'Lỗi lưu thông tin sách!', 'danger');
        return;
      }
      showToast(data.message, 'success');
      setEditingBook(false);
      setPendingCover(null);
      setPendingSpine(null);
      if (coverInputRef.current) coverInputRef.current.value = '';
      if (spineInputRef.current) spineInputRef.current.value = '';
      setBookForm(createDefaultBookForm(books));
      await onRefreshState();
    } catch (err) {
      showToast(err.message || 'Lỗi tải ảnh sách!', 'danger');
    } finally {
      setBusy(false);
    }
  };

  const handleEditBookClick = (b) => {
    setEditingBook(true);
    setPendingCover(null);
    setPendingSpine(null);
    if (coverInputRef.current) coverInputRef.current.value = '';
    if (spineInputRef.current) spineInputRef.current.value = '';
    setBookForm({
      maSach: b.maSach,
      tenSach: b.tenSach,
      tacGia: b.tacGia,
      theLoai: b.theLoai,
      namXB: b.namXB,
      tongSoLuong: b.tongSoLuong,
      soLuongHienCo: b.soLuongHienCo,
      viTri: b.viTri,
      anhBia: b.anhBia || DEFAULT_COVER_PATH,
      anhGay: b.anhGay || DEFAULT_SPINE_PATH,
    });
  };

  const handleDeleteBook = async (maSach) => {
    if (busy) return;
    if (!window.confirm(`Bạn có chắc chắn muốn xóa sách ${maSach} khỏi kho?`)) {
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/book/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ maSach }),
      });
      const data = await res.json();
      if (!data.ok) {
        showToast(data.error || 'Không thể xóa sách!', 'danger');
        return;
      }
      showToast(data.message, 'success');
      await onRefreshState();
    } finally {
      setBusy(false);
    }
  };

  const handleUndoBook = async () => {
    if (!config?.undoCount || config.undoCount <= 0) {
      showToast('Không có thao tác nào để hoàn tác!', 'warning');
      return;
    }
    if (
      !window.confirm(
        `Hiện có ${config.undoCount} thao tác có thể hoàn tác. Bạn có chắc chắn muốn hoàn tác thao tác gần nhất không?`
      )
    ) {
      return;
    }
    const res = await fetch('/api/book/undo', { method: 'POST' });
    const data = await res.json();
    if (!data.ok) {
      showToast(data.error || 'Không có thao tác nào để hoàn tác!', 'warning');
      return;
    }
    showToast(data.message, 'success');
    await onRefreshState();
  };

  // === SCR-A2: DOC GIA & PHI PHAT ===
  const handleUserSubmit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const endpoint = editingUser ? '/api/reader/update' : '/api/reader/add';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...userForm,
          maND: userForm.maND.trim().toUpperCase(),
        }),
      });
      const data = await res.json();
      if (!data.ok) {
        showToast(data.error || 'Lỗi lưu tài khoản!', 'danger');
        return;
      }
      showToast(data.message, 'success');
      setEditingUser(false);
      setUserForm(createDefaultUserForm(users, 'READER'));
      await onRefreshState();
    } finally {
      setBusy(false);
    }
  };

  const handleClearFine = async (u) => {
    if (!u.tongTienPhat || u.tongTienPhat <= 0) return;
    const rawAmount = window.prompt(
      `Nhập số tiền phí phạt cần thu cho độc giả ${u.hoTen} (${u.maND}) — Nợ hiện tại: ${u.tongTienPhat.toLocaleString('vi-VN')}đ:`,
      String(u.tongTienPhat)
    );
    if (rawAmount === null) return;
    const amount = Number(rawAmount.trim());
    if (Number.isNaN(amount) || amount <= 0) {
      showToast('Số tiền thanh toán phải lớn hơn 0đ!', 'warning');
      return;
    }
    const res = await fetch('/api/reader/clear-fine', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ maDocGia: u.maND, amount }),
    });
    const data = await res.json();
    if (!data.ok) {
      showToast(data.error || 'Không thể thanh toán phí phạt!', 'danger');
      return;
    }
    showToast(data.message, 'success');
    await onRefreshState();
  };

  const handleDeleteUser = async (maND) => {
    if (busy) return;
    if (!window.confirm(`Bạn có chắc chắn muốn xóa tài khoản ${maND}?`)) {
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/reader/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ maND }),
      });
      const data = await res.json();
      if (!data.ok) {
        showToast(data.error || 'Không thể xóa tài khoản!', 'danger');
        return;
      }
      showToast(data.message, 'success');
      await onRefreshState();
    } finally {
      setBusy(false);
    }
  };

  // === SCR-A3: MUON / TRA & HANG DOI ===
  const handleCreateBorrow = async (e) => {
    e.preventDefault();
    const res = await fetch('/api/borrow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(borrowForm),
    });
    const data = await res.json();
    if (!data.ok) {
      showToast(data.error || 'Không thể lập phiếu mượn!', 'danger');
      return;
    }
    showToast(data.message, data.mode === 'QUEUED' ? 'warning' : 'success');
    await onRefreshState();
  };

  const handleAdminReturn = async (maGD) => {
    const res = await fetch('/api/return', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ maGD, ngayTra: customReturnDate.trim() }),
    });
    const data = await res.json();
    if (!data.ok) {
      showToast(data.error || 'Không thể xử lý trả sách!', 'danger');
      return;
    }
    showToast(data.message, data.tienPhat > 0 ? 'warning' : 'success');
    await onRefreshState();
  };

  const handleChangeFineStrategy = async (strategy) => {
    try {
      const res = await fetch('/api/system/fine-strategy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ strategy }),
      });
      const data = await res.json();
      if (!data.ok) {
        showToast(data.error || 'Không thể đổi phương thức tính phí!', 'danger');
        return;
      }
      showToast(data.message, 'info');
      await onRefreshState();
    } catch (err) {
      showToast(err.message || 'Lỗi kết nối khi đổi phương thức tính phí!', 'danger');
    }
  };

  // === SCR-A4: CAU HINH & LOG ===
  const handleSaveConfig = async (e) => {
    e.preventDefault();
    const res = await fetch('/api/system/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cfgForm),
    });
    const data = await res.json();
    if (!data.ok) {
      showToast(data.error || 'Không thể lưu cấu hình!', 'danger');
      return;
    }
    showToast(data.message, 'success');
    await onRefreshState();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card workspace-modal admin-workspace"
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="workspace-header">
          <div>
            <span className="workspace-eyebrow">BẢNG ĐIỀU KHIỂN THỦ THƯ</span>
            <h2 className="workspace-title">Quản Trị Thư Viện Aurelia</h2>
          </div>

          <div className="workspace-tabs">
            <button
              type="button"
              className={`ws-tab-btn ${activeTab === 'books' ? 'active' : ''}`}
              onClick={() => setActiveTab('books')}
            >
              Kho sách ({books.length})
            </button>
            <button
              type="button"
              className={`ws-tab-btn ${activeTab === 'readers' ? 'active' : ''}`}
              onClick={() => setActiveTab('readers')}
            >
              Độc giả &amp; Phí phạt ({users.length})
            </button>
            <button
              type="button"
              className={`ws-tab-btn ${activeTab === 'borrows' ? 'active' : ''}`}
              onClick={() => setActiveTab('borrows')}
            >
              Mượn/Trả &amp; Hàng đợi ({activeTransactions.length})
            </button>
            <button
              type="button"
              className={`ws-tab-btn ${activeTab === 'system' ? 'active' : ''}`}
              onClick={() => setActiveTab('system')}
            >
              Nhật ký &amp; Cấu hình
            </button>
          </div>

          <button type="button" className="modal-close-btn ws-close" onClick={onClose}>
            Đóng ×
          </button>
        </div>

        <div className="workspace-body">
          {/* ================= PHAN HE 1: QUAN LY KHO SACH ================= */}
          {activeTab === 'books' && (
            <div className="ws-section-stack">
              <div className="ws-toolbar">
                <div className="ws-toolbar-left">
                  <h3>Danh mục Kho sách ({books.length} đầu sách)</h3>
                  <button
                    type="button"
                    className="ws-action-btn"
                    onClick={() => onToggleReverseTraversal && onToggleReverseTraversal()}
                    title="Đảo ngược thứ tự hiển thị danh sách sách"
                  >
                    {reverseTraversal
                      ? 'Thứ tự hiển thị: Cuối → Đầu'
                      : 'Thứ tự hiển thị: Đầu → Cuối'}
                  </button>
                </div>

                <button
                  type="button"
                  className="ws-action-btn primary"
                  onClick={handleUndoBook}
                  title="Hoàn tác thao tác Thêm / Sửa / Xóa sách vừa thực hiện"
                >
                  ↺ Hoàn tác thao tác vừa làm ({config?.undoCount || 0})
                </button>
              </div>

              {/* Form Them / Cap nhat Sach */}
              <form className="ws-inline-form" onSubmit={handleBookSubmit}>
                <div className="ws-form-row">
                  <label className="form-field">
                    <span>Mã sách (BKxxx)</span>
                    <input
                      type="text"
                      value={bookForm.maSach}
                      disabled={editingBook}
                      onChange={(e) =>
                        setBookForm({ ...bookForm, maSach: e.target.value })
                      }
                      placeholder="VD: BK013"
                      required
                    />
                  </label>
                  <label className="form-field flex-2">
                    <span>Tên sách</span>
                    <input
                      type="text"
                      value={bookForm.tenSach}
                      onChange={(e) =>
                        setBookForm({ ...bookForm, tenSach: e.target.value })
                      }
                      placeholder="Nhập tên sách..."
                      required
                    />
                  </label>
                  <label className="form-field">
                    <span>Tác giả</span>
                    <input
                      type="text"
                      value={bookForm.tacGia}
                      onChange={(e) =>
                        setBookForm({ ...bookForm, tacGia: e.target.value })
                      }
                      placeholder="Tên tác giả..."
                      required
                    />
                  </label>
                  <label className="form-field">
                    <span>Thể loại</span>
                    <input
                      type="text"
                      value={bookForm.theLoai}
                      onChange={(e) =>
                        setBookForm({ ...bookForm, theLoai: e.target.value })
                      }
                      placeholder="VD: Giao Trinh"
                      required
                    />
                  </label>
                </div>

                <div className="ws-form-row">
                  <label className="form-field">
                    <span>Năm XB</span>
                    <input
                      type="number"
                      value={bookForm.namXB}
                      onChange={(e) =>
                        setBookForm({ ...bookForm, namXB: e.target.value })
                      }
                      required
                    />
                  </label>
                  <label className="form-field">
                    <span>Tổng số lượng</span>
                    <input
                      type="number"
                      min="1"
                      value={bookForm.tongSoLuong}
                      onChange={(e) =>
                        setBookForm({ ...bookForm, tongSoLuong: e.target.value })
                      }
                      required
                    />
                  </label>
                  <label className="form-field">
                    <span>Số lượng hiện có</span>
                    <input
                      type="number"
                      min="0"
                      value={bookForm.soLuongHienCo}
                      onChange={(e) =>
                        setBookForm({
                          ...bookForm,
                          soLuongHienCo: e.target.value,
                        })
                      }
                      required
                    />
                  </label>
                  <label className="form-field">
                    <span>Vị trí kệ (VD: A1-T2)</span>
                    <input
                      type="text"
                      value={bookForm.viTri}
                      onChange={(e) =>
                        setBookForm({ ...bookForm, viTri: e.target.value })
                      }
                      placeholder="A1-T2"
                      required
                    />
                  </label>
                </div>

                <div className="ws-form-row">
                  <div className="form-field flex-2">
                    <span>Ảnh bìa sách</span>
                    <input
                      ref={coverInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      style={{ display: 'none' }}
                      onChange={(e) => handlePickImageFile('covers', e)}
                    />
                    <div className="ws-file-picker">
                      <img
                        src={
                          pendingCover
                            ? pendingCover.dataUrl
                            : resolveBookImageUrl(bookForm.anhBia, `/${DEFAULT_COVER_PATH}`)
                        }
                        alt="Xem trước ảnh bìa"
                        className="ws-file-thumb cover-thumb"
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = `/${DEFAULT_COVER_PATH}`;
                        }}
                      />
                      <div className="ws-file-meta">
                        <span
                          className="ws-file-name"
                          title={
                            pendingCover
                              ? pendingCover.fileName
                              : bookForm.anhBia || DEFAULT_COVER_PATH
                          }
                        >
                          {pendingCover
                            ? pendingCover.fileName
                            : extractFileName(bookForm.anhBia, 'default_cover.png')}
                        </span>
                        <small className="ws-file-hint">
                          {pendingCover
                            ? 'Sẽ lưu vào data/images/covers/'
                            : bookForm.anhBia === DEFAULT_COVER_PATH
                            ? 'Đang dùng ảnh bìa mặc định'
                            : 'Đang lưu trong kho ảnh dự án'}
                        </small>
                      </div>
                      <div className="ws-file-actions">
                        <button
                          type="button"
                          className="ws-action-btn"
                          onClick={() => coverInputRef.current?.click()}
                        >
                          Chọn ảnh...
                        </button>
                        {(pendingCover ||
                          (bookForm.anhBia && bookForm.anhBia !== DEFAULT_COVER_PATH)) && (
                          <button
                            type="button"
                            className="ws-action-btn"
                            title="Khôi phục về ảnh bìa mặc định"
                            onClick={() => handleResetDefaultImage('covers')}
                          >
                            Mặc định
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="form-field flex-2">
                    <span>Ảnh gáy sách</span>
                    <input
                      ref={spineInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      style={{ display: 'none' }}
                      onChange={(e) => handlePickImageFile('spines', e)}
                    />
                    <div className="ws-file-picker">
                      <img
                        src={
                          pendingSpine
                            ? pendingSpine.dataUrl
                            : resolveBookImageUrl(bookForm.anhGay, `/${DEFAULT_SPINE_PATH}`)
                        }
                        alt="Xem trước ảnh gáy"
                        className="ws-file-thumb spine-thumb"
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = `/${DEFAULT_SPINE_PATH}`;
                        }}
                      />
                      <div className="ws-file-meta">
                        <span
                          className="ws-file-name"
                          title={
                            pendingSpine
                              ? pendingSpine.fileName
                              : bookForm.anhGay || DEFAULT_SPINE_PATH
                          }
                        >
                          {pendingSpine
                            ? pendingSpine.fileName
                            : extractFileName(bookForm.anhGay, 'default_spine.png')}
                        </span>
                        <small className="ws-file-hint">
                          {pendingSpine
                            ? 'Sẽ lưu vào data/images/spines/'
                            : bookForm.anhGay === DEFAULT_SPINE_PATH
                            ? 'Đang dùng ảnh gáy mặc định'
                            : 'Đang lưu trong kho ảnh dự án'}
                        </small>
                      </div>
                      <div className="ws-file-actions">
                        <button
                          type="button"
                          className="ws-action-btn"
                          onClick={() => spineInputRef.current?.click()}
                        >
                          Chọn ảnh...
                        </button>
                        {(pendingSpine ||
                          (bookForm.anhGay && bookForm.anhGay !== DEFAULT_SPINE_PATH)) && (
                          <button
                            type="button"
                            className="ws-action-btn"
                            title="Khôi phục về ảnh gáy mặc định"
                            onClick={() => handleResetDefaultImage('spines')}
                          >
                            Mặc định
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="ws-form-btns">
                    <button type="submit" className="primary-gold-btn" disabled={busy}>
                      {editingBook ? 'Lưu cập nhật' : '+ Thêm sách mới'}
                    </button>
                    {editingBook && (
                      <button
                        type="button"
                        className="ws-action-btn"
                        onClick={() => {
                          setEditingBook(false);
                          setPendingCover(null);
                          setPendingSpine(null);
                          if (coverInputRef.current) coverInputRef.current.value = '';
                          if (spineInputRef.current) spineInputRef.current.value = '';
                          setBookForm(createDefaultBookForm(books));
                        }}
                      >
                        Hủy
                      </button>
                    )}
                  </div>
                </div>
              </form>

              {/* Bang danh sach kho sach */}
              <div className="ws-table-wrap">
                <table className="ws-table">
                  <thead>
                    <tr>
                      <th>Mã sách</th>
                      <th>Tên sách</th>
                      <th>Tác giả</th>
                      <th>Thể loại</th>
                      <th>Năm XB</th>
                      <th>Vị trí kệ</th>
                      <th>Tồn kho</th>
                      <th>Lượt mượn</th>
                      <th>Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {displayedBooks.map((b) => (
                      <tr key={b.maSach}>
                        <td className="mono-cell">{b.maSach}</td>
                        <td>
                          <strong>{getDisplayTitle(b)}</strong>
                        </td>
                        <td>{b.tacGia}</td>
                        <td>{getDisplayGenre(b.theLoai)}</td>
                        <td>{b.namXB}</td>
                        <td className="mono-cell">{b.viTri}</td>
                        <td>
                          <span
                            className={`stock-status-pill ${
                              b.soLuongHienCo === 0
                                ? 'stock-out'
                                : 'stock-available'
                            }`}
                          >
                            {b.soLuongHienCo}/{b.tongSoLuong}
                          </span>
                        </td>
                        <td>{b.soLuotMuon}</td>
                        <td>
                          <div className="ws-row-actions">
                            <button
                              type="button"
                              className="ws-action-btn"
                              onClick={() => handleEditBookClick(b)}
                            >
                              Sửa
                            </button>
                            <button
                              type="button"
                              className="ws-action-btn danger"
                              disabled={b.soLuongHienCo < b.tongSoLuong}
                              title={
                                b.soLuongHienCo < b.tongSoLuong
                                  ? 'Không thể xóa sách đang có người mượn'
                                  : 'Xóa sách'
                              }
                              onClick={() => handleDeleteBook(b.maSach)}
                            >
                              Xóa
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ================= PHAN HE 2: QUAN LY DOC GIA & PHI PHAT ================= */}
          {activeTab === 'readers' && (
            <div className="ws-section-stack">
              <div className="ws-toolbar">
                <h3>Quản lý Tài khoản Độc giả &amp; Thủ thư ({users.length})</h3>
                <form
                  style={{ display: 'flex', gap: '8px', alignItems: 'center' }}
                  onSubmit={handleLookupUserById}
                >
                  <input
                    type="text"
                    className="ws-search-input"
                    placeholder="Tra cứu theo mã tài khoản (VD: RD001, AD001)..."
                    value={lookupUserCode}
                    onChange={(e) => setLookupUserCode(e.target.value)}
                  />
                  <button type="submit" className="ws-action-btn primary">
                    Tra cứu
                  </button>
                  {lookedUpUser && (
                    <button
                      type="button"
                      className="ws-action-btn"
                      onClick={() => {
                        setLookedUpUser(null);
                        setLookupUserCode('');
                      }}
                    >
                      Đóng
                    </button>
                  )}
                </form>
              </div>

              {lookedUpUser && (
                <div className="active-borrow-notice">
                  <div>
                    <strong>
                      Kết quả tra cứu: {lookedUpUser.maND} — {lookedUpUser.hoTen}
                    </strong>
                    <span>
                      Số ĐT: {lookedUpUser.soDienThoai} · Vai trò: {lookedUpUser.vaiTro === 'ADMIN' ? 'Thủ thư' : 'Độc giả'} ·{' '}
                      {lookedUpUser.vaiTro === 'ADMIN'
                        ? `Ca trực: ${lookedUpUser.caTruc}`
                        : `Tiền phạt nợ: ${(lookedUpUser.tongTienPhat || 0).toLocaleString('vi-VN')}đ`}
                    </span>
                  </div>
                </div>
              )}

              <form className="ws-inline-form" onSubmit={handleUserSubmit}>
                <div className="ws-form-row">
                  <label className="form-field">
                    <span>Vai trò</span>
                    <select
                      className="ws-select"
                      value={userForm.vaiTro}
                      disabled={editingUser}
                      onChange={(e) => {
                        const role = e.target.value;
                        setUserForm({
                          ...userForm,
                          vaiTro: role,
                          maND: getNextUserCode(users, role),
                        });
                      }}
                    >
                      <option value="READER">Độc giả (RDxxx)</option>
                      <option value="ADMIN">Thủ thư (ADxxx)</option>
                    </select>
                  </label>
                  <label className="form-field">
                    <span>Mã tài khoản</span>
                    <input
                      type="text"
                      value={userForm.maND}
                      disabled={editingUser}
                      onChange={(e) =>
                        setUserForm({ ...userForm, maND: e.target.value })
                      }
                      required
                    />
                  </label>
                  <label className="form-field flex-2">
                    <span>Họ và tên</span>
                    <input
                      type="text"
                      value={userForm.hoTen}
                      onChange={(e) =>
                        setUserForm({ ...userForm, hoTen: e.target.value })
                      }
                      placeholder="Nhập họ tên..."
                      required
                    />
                  </label>
                  <label className="form-field">
                    <span>Số điện thoại (10 số)</span>
                    <input
                      type="text"
                      value={userForm.soDienThoai}
                      onChange={(e) =>
                        setUserForm({ ...userForm, soDienThoai: e.target.value })
                      }
                      required
                    />
                  </label>
                  <label className="form-field">
                    <span>{editingUser ? 'Mật khẩu mới (để trống = giữ nguyên)' : 'Mật khẩu'}</span>
                    <input
                      type="text"
                      value={userForm.matKhau}
                      onChange={(e) =>
                        setUserForm({ ...userForm, matKhau: e.target.value })
                      }
                      placeholder={editingUser ? 'Để trống nếu không đổi...' : 'Nhập mật khẩu...'}
                      required={!editingUser}
                    />
                  </label>
                  {userForm.vaiTro === 'ADMIN' && (
                    <label className="form-field">
                      <span>Ca trực</span>
                      <input
                        type="text"
                        value={userForm.caTruc}
                        onChange={(e) =>
                          setUserForm({ ...userForm, caTruc: e.target.value })
                        }
                      />
                    </label>
                  )}
                  <div className="ws-form-btns">
                    <button type="submit" className="primary-gold-btn" disabled={busy}>
                      {editingUser ? 'Lưu cập nhật' : '+ Thêm tài khoản'}
                    </button>
                    {editingUser && (
                      <button
                        type="button"
                        className="ws-action-btn"
                        onClick={() => {
                          setEditingUser(false);
                          setUserForm(createDefaultUserForm(users, 'READER'));
                        }}
                      >
                        Hủy
                      </button>
                    )}
                  </div>
                </div>
              </form>

              <div className="ws-table-wrap">
                <table className="ws-table">
                  <thead>
                    <tr>
                      <th>Mã TK</th>
                      <th>Họ và tên</th>
                      <th>Số điện thoại</th>
                      <th>Vai trò</th>
                      <th>Ca trực / Phí quá hạn</th>
                      <th>Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => (
                      <tr key={u.maND}>
                        <td className="mono-cell">{u.maND}</td>
                        <td>
                          <strong>{u.hoTen}</strong>
                        </td>
                        <td>{u.soDienThoai}</td>
                        <td>
                          <span className="genre-tag">
                            {u.vaiTro === 'ADMIN' ? 'Thủ thư' : 'Độc giả'}
                          </span>
                        </td>
                        <td>
                          {u.vaiTro === 'ADMIN' ? (
                            u.caTruc
                          ) : u.tongTienPhat > 0 ? (
                            <span className="stock-status-pill stock-out">
                              Nợ phí: {u.tongTienPhat.toLocaleString('vi-VN')}đ
                            </span>
                          ) : (
                            <span className="stock-status-pill stock-available">
                              0đ
                            </span>
                          )}
                        </td>
                        <td>
                          <div className="ws-row-actions">
                            {u.vaiTro === 'READER' && u.tongTienPhat > 0 && (
                              <button
                                type="button"
                                className="ws-action-btn primary"
                                onClick={() => handleClearFine(u)}
                              >
                                Thu phí phạt
                              </button>
                            )}
                            <button
                              type="button"
                              className="ws-action-btn"
                              onClick={() => {
                                setEditingUser(true);
                                setUserForm({
                                  vaiTro: u.vaiTro,
                                  maND: u.maND,
                                  hoTen: u.hoTen,
                                  soDienThoai: u.soDienThoai,
                                  matKhau: '',
                                  caTruc: u.caTruc || 'Ca Sang',
                                  tongTienPhat: u.tongTienPhat || 0,
                                });
                              }}
                            >
                              Sửa
                            </button>
                            <button
                              type="button"
                              className="ws-action-btn danger"
                              onClick={() => handleDeleteUser(u.maND)}
                            >
                              Xóa
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ================= PHAN HE 3: MUON / TRA & HANG DOI ================= */}
          {activeTab === 'borrows' && (
            <div className="ws-section-stack">
              {/* Lap phieu muon & Chon cach tinh phi phat */}
              <div className="ws-two-col-forms">
                <form className="ws-form-card" onSubmit={handleCreateBorrow}>
                  <h3>Lập Phiếu Mượn / Đăng Ký Chờ</h3>
                  <p className="ws-form-desc">
                    Nếu sách còn trên kệ sẽ lập phiếu mượn ngay; nếu hết sách sẽ tự động xếp vào danh sách đặt chờ.
                  </p>
                  <div className="ws-form-row">
                    <label className="form-field">
                      <span>Chọn Độc giả</span>
                      <select
                        className="ws-select"
                        value={borrowForm.maDocGia}
                        onChange={(e) =>
                          setBorrowForm({
                            ...borrowForm,
                            maDocGia: e.target.value,
                          })
                        }
                      >
                        {readerList.map((r) => (
                          <option key={r.maND} value={r.maND}>
                            {r.maND} — {r.hoTen}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="form-field">
                      <span>Chọn Sách</span>
                      <select
                        className="ws-select"
                        value={borrowForm.maSach}
                        onChange={(e) =>
                          setBorrowForm({
                            ...borrowForm,
                            maSach: e.target.value,
                          })
                        }
                      >
                        {books.map((b) => (
                          <option key={b.maSach} value={b.maSach}>
                            {b.maSach} — {getDisplayTitle(b)} (Còn {b.soLuongHienCo})
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="form-field">
                      <span>Ngày mượn (DD/MM/YYYY)</span>
                      <input
                        type="text"
                        value={borrowForm.ngayMuon}
                        onChange={(e) =>
                          setBorrowForm({
                            ...borrowForm,
                            ngayMuon: e.target.value,
                          })
                        }
                        required
                      />
                    </label>
                  </div>
                  <button type="submit" className="primary-gold-btn">
                    Lập phiếu mượn sách
                  </button>
                </form>

                <div className="ws-form-card">
                  <h3>Cài đặt Xử lý Trả sách &amp; Biểu phí quá hạn</h3>
                  <p className="ws-form-desc">
                    Chọn ngày trả thực tế để hệ thống tính số ngày quá hạn và tự động cấp sách cho người đầu tiên trong danh sách chờ.
                  </p>

                  <label className="form-field">
                    <span>Ngày trả thực tế áp dụng khi bấm "Nhận trả sách" (DD/MM/YYYY)</span>
                    <input
                      type="text"
                      value={customReturnDate}
                      onChange={(e) => setCustomReturnDate(e.target.value)}
                      placeholder="VD: 25/11/2026"
                    />
                  </label>

                  <div className="form-field">
                    <span>Phương thức tính phí quá hạn</span>
                    <div className="ws-row-actions">
                      <button
                        type="button"
                        className={`ws-action-btn ${
                          config?.fineStrategy !== 'PROGRESSIVE' ? 'primary' : ''
                        }`}
                        onClick={() => handleChangeFineStrategy('STANDARD')}
                      >
                        Tiêu chuẩn ({(config?.finePerDay || 5000).toLocaleString('vi-VN')}đ/ngày)
                      </button>
                      <button
                        type="button"
                        className={`ws-action-btn ${
                          config?.fineStrategy === 'PROGRESSIVE' ? 'primary' : ''
                        }`}
                        onClick={() => handleChangeFineStrategy('PROGRESSIVE')}
                      >
                        Lũy tiến (1.0x → 1.5x → 2.0x)
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Danh sach phieu dang muon */}
              <div className="ws-subblock">
                <h3>Phiếu đang mượn ({activeTransactions.length})</h3>
                <div className="ws-table-wrap">
                  <table className="ws-table">
                    <thead>
                      <tr>
                        <th>Mã phiếu</th>
                        <th>Độc giả</th>
                        <th>Mã sách</th>
                        <th>Ngày mượn</th>
                        <th>Hạn trả</th>
                        <th>Thao tác</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activeTransactions.map((t) => (
                        <tr key={t.maGD}>
                          <td className="mono-cell">{t.maGD}</td>
                          <td>{t.maDocGia}</td>
                          <td className="mono-cell">{t.maSach}</td>
                          <td>{t.ngayMuon}</td>
                          <td>{t.hanTra}</td>
                          <td>
                            <button
                              type="button"
                              className="ws-action-btn primary"
                              onClick={() => handleAdminReturn(t.maGD)}
                            >
                              Nhận trả sách ({customReturnDate})
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Hang doi cho */}
              <div className="ws-subblock">
                <h3>Danh sách độc giả đang đặt chờ ({waitQueue.length})</h3>
                {waitQueue.length === 0 ? (
                  <div className="ws-empty-box">
                    Hiện không có yêu cầu nào trong danh sách đặt chờ.
                  </div>
                ) : (
                  <div className="ws-table-wrap">
                    <table className="ws-table">
                      <thead>
                        <tr>
                          <th>Thứ tự ưu tiên</th>
                          <th>Mã độc giả</th>
                          <th>Mã sách chờ</th>
                          <th>Ngày đăng ký</th>
                        </tr>
                      </thead>
                      <tbody>
                        {waitQueue.map((q, idx) => (
                          <tr key={idx}>
                            <td className="mono-cell">#{idx + 1}</td>
                            <td>{q.maDocGia}</td>
                            <td className="mono-cell">{q.maSach}</td>
                            <td>{q.ngayDangKy}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Lich su toan bo giao dich muon / tra (handleViewAllTransactions - SCR-A3) */}
              <div className="ws-subblock">
                <h3>Lịch sử toàn bộ giao dịch Mượn / Trả ({transactions.length})</h3>
                {transactions.length === 0 ? (
                  <div className="ws-empty-box">
                    Chưa có giao dịch mượn / trả nào được ghi nhận.
                  </div>
                ) : (
                  <div className="ws-table-wrap">
                    <table className="ws-table">
                      <thead>
                        <tr>
                          <th>Mã GD</th>
                          <th>Mã ĐG</th>
                          <th>Mã sách</th>
                          <th>Ngày mượn</th>
                          <th>Hạn trả</th>
                          <th>Ngày trả thực tế</th>
                          <th>Trạng thái</th>
                          <th>Tiền phạt</th>
                        </tr>
                      </thead>
                      <tbody>
                        {transactions.map((t) => (
                          <tr key={t.maGD}>
                            <td className="mono-cell">{t.maGD}</td>
                            <td>{t.maDocGia}</td>
                            <td className="mono-cell">{t.maSach}</td>
                            <td>{t.ngayMuon}</td>
                            <td>{t.hanTra}</td>
                            <td>{t.ngayTraThucTe === 'CHUA_TRA' ? 'Chưa trả' : t.ngayTraThucTe}</td>
                            <td>
                              <span
                                className={`stock-status-pill ${
                                  t.trangThai === 'DANG_MUON'
                                    ? 'stock-out'
                                    : 'stock-available'
                                }`}
                              >
                                {t.trangThai === 'DANG_MUON' ? 'Đang mượn' : 'Đã trả'}
                              </span>
                            </td>
                            <td>{(t.tienPhat || 0).toLocaleString('vi-VN')}đ</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ================= PHAN HE 4: NHAT KY & CAU HINH HE THONG ================= */}
          {activeTab === 'system' && (
            <div className="ws-section-stack">
              <div className="ws-two-col-forms">
                <form className="ws-form-card" onSubmit={handleSaveConfig}>
                  <h3>Tham số Cấu hình Thư viện</h3>
                  <p className="ws-form-desc">
                    Điều chỉnh hạn mượn và mức phí quá hạn, lưu trực tiếp vào hệ thống.
                  </p>

                  <div className="ws-form-row">
                    <label className="form-field">
                      <span>Phí quá hạn mỗi ngày (VNĐ)</span>
                      <input
                        type="number"
                        value={cfgForm.finePerDay}
                        onChange={(e) =>
                          setCfgForm({ ...cfgForm, finePerDay: e.target.value })
                        }
                        required
                      />
                    </label>
                    <label className="form-field">
                      <span>Số ngày mượn tối đa</span>
                      <input
                        type="number"
                        value={cfgForm.maxBorrowDays}
                        onChange={(e) =>
                          setCfgForm({
                            ...cfgForm,
                            maxBorrowDays: e.target.value,
                          })
                        }
                        required
                      />
                    </label>
                  </div>

                  <div className="ws-form-row">
                    <label className="form-field">
                      <span>Năm xuất bản tối thiểu</span>
                      <input
                        type="number"
                        value={cfgForm.minYear}
                        onChange={(e) =>
                          setCfgForm({ ...cfgForm, minYear: e.target.value })
                        }
                        required
                      />
                    </label>
                    <label className="form-field">
                      <span>Năm xuất bản tối đa</span>
                      <input
                        type="number"
                        value={cfgForm.maxYear}
                        onChange={(e) =>
                          setCfgForm({ ...cfgForm, maxYear: e.target.value })
                        }
                        required
                      />
                    </label>
                  </div>

                  <button type="submit" className="primary-gold-btn">
                    Lưu cấu hình hệ thống
                  </button>
                </form>

                {/* Nhat ky file system.log */}
                <div className="ws-form-card">
                  <div className="ws-toolbar">
                    <h3>Nhật ký hoạt động hệ thống</h3>
                    <button
                      type="button"
                      className="ws-action-btn"
                      onClick={fetchLogs}
                    >
                      Làm mới
                    </button>
                  </div>
                  <div className="ws-log-box">
                    {systemLogs.length === 0 ? (
                      <div>Chưa có bản ghi nhật ký.</div>
                    ) : (
                      systemLogs.map((line, i) => (
                        <div key={i} className="ws-log-line">
                          {line}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>

              {/* Lich su giao dich toan he thong */}
              <div className="ws-subblock">
                <h3>Lịch sử thao tác gần nhất ({historyStack.length})</h3>
                <div className="ws-table-wrap">
                  <table className="ws-table">
                    <thead>
                      <tr>
                        <th>Mã nhật ký</th>
                        <th>Loại thao tác</th>
                        <th>Mã sách</th>
                        <th>Tài khoản</th>
                        <th>Ngày thực hiện</th>
                      </tr>
                    </thead>
                    <tbody>
                      {historyStack.map((h) => (
                        <tr key={h.maLog}>
                          <td className="mono-cell">{h.maLog}</td>
                          <td>{formatAdminHistoryAction(h.loaiGiaoDich)}</td>
                          <td className="mono-cell">{h.maSach}</td>
                          <td>{h.maDocGia}</td>
                          <td>{h.ngayThucHien}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
