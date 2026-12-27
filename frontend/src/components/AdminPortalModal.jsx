import React, { useEffect, useRef, useState } from 'react';
import {
  getDisplayGenre,
  getDisplayTitle,
  resolveBookImageUrl,
} from '../utils/bookArtGenerator.js';

const DEFAULT_COVER_PATH = 'data/images/covers/default_cover.png';
const DEFAULT_SPINE_PATH = 'data/images/spines/default_spine.png';

const SORT_STRATEGIES = [
  { value: 0, label: 'Mặc định (Thứ tự kho)' },
  { value: 1, label: 'Tên sách (A → Z)' },
  { value: 2, label: 'Tác giả (A → Z)' },
  { value: 3, label: 'Năm xuất bản (Mới nhất)' },
  { value: 4, label: 'Tồn kho (Nhiều nhất)' },
  { value: 5, label: 'Lượt mượn (Cao nhất)' },
];

const USER_SEARCH_SCOPES = [
  {
    value: 'id',
    label: 'Theo mã tài khoản',
    placeholder: 'Nhập mã tài khoản (VD: RD001, AD001)...',
  },
  {
    value: 'name',
    label: 'Theo họ và tên',
    placeholder: 'Nhập họ và tên (VD: Tran Ngoc Hieu)...',
  },
  {
    value: 'phone',
    label: 'Theo số điện thoại',
    placeholder: 'Nhập số điện thoại (VD: 0905111222)...',
  },
];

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

function getTodayYYYYMMDD() {
  const d = new Date();
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${yyyy}-${mm}-${dd}`;
}

function isValidYYYYMMDD(isoStr) {
  if (!isoStr || typeof isoStr !== 'string') return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoStr.trim());
  if (!match) return false;
  const year = parseInt(match[1], 10);
  const month = parseInt(match[2], 10);
  const day = parseInt(match[3], 10);
  if (year < 1900 || year > 9999 || month < 1 || month > 12 || day < 1) {
    return false;
  }
  const daysInMonth = new Date(year, month, 0).getDate();
  return day <= daysInMonth;
}

function isoToDDMMYYYY(isoStr) {
  if (!isValidYYYYMMDD(isoStr)) return '';
  const [yyyy, mm, dd] = isoStr.trim().split('-');
  return `${dd}/${mm}/${yyyy}`;
}

function addDaysToIsoDDMMYYYY(isoStr, days) {
  if (!isValidYYYYMMDD(isoStr)) return '';
  const [yyyy, mm, dd] = isoStr.trim().split('-').map((n) => parseInt(n, 10));
  const offset = Number.isFinite(Number(days)) ? parseInt(days, 10) : 14;
  const d = new Date(yyyy, mm - 1, dd + offset);
  const outDD = String(d.getDate()).padStart(2, '0');
  const outMM = String(d.getMonth() + 1).padStart(2, '0');
  const outYYYY = d.getFullYear();
  return `${outDD}/${outMM}/${outYYYY}`;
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
  currentUser = null,
  config,
  books = [],
  users = [],
  transactions = [],
  waitQueue = [],
  historyStack = [],
  sortChoice = 0,
  onSortChange,
  onRefreshState,
  showToast,
}) {
  const [activeTab, setActiveTab] = useState(initialTab); // 'books' | 'readers' | 'borrows' | 'system'
  const [busy, setBusy] = useState(false);
  const [lookupUserScope, setLookupUserScope] = useState('id');
  const [lookupUserQuery, setLookupUserQuery] = useState('');
  const [userSearchResult, setUserSearchResult] = useState(null);
  const userSearchInputRef = useRef(null);
  const [sortDropdownOpen, setSortDropdownOpen] = useState(false);
  const sortWrapRef = useRef(null);
  const workspaceBodyRef = useRef(null);
  const bookFormRef = useRef(null);
  const bookTitleInputRef = useRef(null);
  const userFormRef = useRef(null);
  const userNameInputRef = useRef(null);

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

  // Form SCR-A3: Lap phieu muon (hanTra tu dong tinh = ngayMuon + maxBorrowDays)
  const [borrowForm, setBorrowForm] = useState({
    maDocGia: 'RD001',
    maSach: 'BK001',
    ngayMuon: getTodayYYYYMMDD(),
  });
  const [borrowFormError, setBorrowFormError] = useState('');

  // Form SCR-A4: Chi cho phep chinh sua so ngay muon toi da (cac thong so khac co dinh)
  const [maxBorrowDaysInput, setMaxBorrowDaysInput] = useState(
    config?.maxBorrowDays ?? 14
  );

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
      requestAnimationFrame(() => {
        if (workspaceBodyRef.current) {
          workspaceBodyRef.current.scrollTo({ top: 0, behavior: 'smooth' });
        }
        if (bookTitleInputRef.current) {
          bookTitleInputRef.current.focus({ preventScroll: true });
        }
      });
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
      setMaxBorrowDaysInput(config.maxBorrowDays ?? 14);
    }
  }, [config]);

  // Dong menu Sap xep khi click ra ngoai
  useEffect(() => {
    const handleOutside = (e) => {
      if (sortWrapRef.current && !sortWrapRef.current.contains(e.target)) {
        setSortDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  if (!isOpen) return null;

  const displayedBooks = books;
  const displayedUsers = userSearchResult ? userSearchResult.users : users;
  const activeUserScope =
    USER_SEARCH_SCOPES.find((sc) => sc.value === lookupUserScope) ||
    USER_SEARCH_SCOPES[0];
  const activeSort =
    SORT_STRATEGIES.find((s) => s.value === Number(sortChoice)) ||
    SORT_STRATEGIES[0];
  const readerList = users.filter((u) => u.vaiTro === 'READER');
  const adminCount = users.filter((u) => u.vaiTro === 'ADMIN').length;
  const activeTransactions = transactions.filter((t) => t.trangThai === 'DANG_MUON');

  const executeUserSearch = async (scope, query, silent = false) => {
    const trimmed = String(query || '').trim();
    if (!trimmed) {
      setUserSearchResult(null);
      return;
    }
    try {
      const res = await fetch(
        `/api/reader/search?scope=${encodeURIComponent(scope)}&q=${encodeURIComponent(trimmed)}`
      );
      const data = await res.json();
      if (data.ok) {
        const matched = data.users || [];
        setUserSearchResult({
          scope,
          query: trimmed,
          searchMode: data.searchMode || 'LINEAR_ON',
          users: matched,
        });
        if (!silent) {
          const scopeObj =
            USER_SEARCH_SCOPES.find((sc) => sc.value === scope) ||
            USER_SEARCH_SCOPES[0];
          if (matched.length > 0) {
            showToast(
              `Tìm thấy ${matched.length} tài khoản (${scopeObj.label}: "${trimmed}")`,
              'success'
            );
          } else {
            showToast(
              `Không tìm thấy tài khoản nào (${scopeObj.label}: "${trimmed}")`,
              'warning'
            );
          }
        }
      } else if (!silent) {
        showToast(data.error || 'Lỗi tra cứu tài khoản!', 'danger');
      }
    } catch (err) {
      if (!silent) {
        showToast(err.message || 'Lỗi tra cứu tài khoản!', 'danger');
      }
    }
  };

  const handleLookupUsers = async (e) => {
    e.preventDefault();
    if (!String(lookupUserQuery || '').trim()) {
      showToast('Vui lòng nhập thông tin cần tra cứu!', 'warning');
      return;
    }
    await executeUserSearch(lookupUserScope, lookupUserQuery, false);
  };

  const handleUserScopeChange = (newScope) => {
    setLookupUserScope(newScope);
    setUserSearchResult(null);
    setLookupUserQuery('');
    setTimeout(() => {
      if (userSearchInputRef.current) {
        userSearchInputRef.current.focus();
      }
    }, 0);
  };

  const handleResetUserSearch = () => {
    setUserSearchResult(null);
    setLookupUserQuery('');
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
    requestAnimationFrame(() => {
      if (workspaceBodyRef.current) {
        workspaceBodyRef.current.scrollTo({ top: 0, behavior: 'smooth' });
      } else if (bookFormRef.current) {
        bookFormRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      if (bookTitleInputRef.current) {
        bookTitleInputRef.current.focus({ preventScroll: true });
      }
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

  // === SCR-A2: QUAN LY DOC GIA ===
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
      if (userSearchResult) {
        await executeUserSearch(userSearchResult.scope, userSearchResult.query, true);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteUser = async (maND) => {
    if (busy) return;
    if (currentUser && currentUser.maND === maND) {
      showToast('Không thể tự xóa tài khoản đang đăng nhập!', 'warning');
      return;
    }
    const targetUser = users.find((u) => u.maND === maND);
    if (targetUser && targetUser.vaiTro === 'ADMIN' && adminCount <= 1) {
      showToast('Không thể xóa Thủ thư cuối cùng của hệ thống!', 'warning');
      return;
    }
    if (!window.confirm(`Bạn có chắc chắn muốn xóa tài khoản ${maND}?`)) {
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/reader/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          maND,
          currentUserId: currentUser?.maND || '',
        }),
      });
      const data = await res.json();
      if (!data.ok) {
        showToast(data.error || 'Không thể xóa tài khoản!', 'danger');
        return;
      }
      showToast(data.message, 'success');
      await onRefreshState();
      if (userSearchResult) {
        await executeUserSearch(userSearchResult.scope, userSearchResult.query, true);
      }
    } finally {
      setBusy(false);
    }
  };

  // === SCR-A3: MUON / TRA & HANG DOI ===
  const handleCreateBorrow = async (e) => {
    e.preventDefault();
    setBorrowFormError('');

    const maDocGia = String(borrowForm.maDocGia || '').trim().toUpperCase();
    const maSach = String(borrowForm.maSach || '').trim().toUpperCase();

    if (!maDocGia) {
      const msg = 'Vui lòng chọn độc giả!';
      setBorrowFormError(msg);
      showToast(msg, 'danger');
      return;
    }

    if (!maSach) {
      const msg = 'Vui lòng chọn sách cần mượn!';
      setBorrowFormError(msg);
      showToast(msg, 'danger');
      return;
    }

    if (!isValidYYYYMMDD(borrowForm.ngayMuon)) {
      const msg = 'Ngày mượn không hợp lệ! Vui lòng chọn đúng ngày/tháng/năm.';
      setBorrowFormError(msg);
      showToast(msg, 'danger');
      return;
    }

    const ngayMuonFormatted = isoToDDMMYYYY(borrowForm.ngayMuon);

    const res = await fetch('/api/borrow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        maDocGia,
        maSach,
        ngayMuon: ngayMuonFormatted,
      }),
    });
    const data = await res.json();
    if (!data.ok) {
      const errMsg = data.error || 'Không thể lập phiếu mượn!';
      setBorrowFormError(errMsg);
      showToast(errMsg, 'danger');
      return;
    }
    setBorrowFormError('');
    showToast(data.message, data.mode === 'QUEUED' ? 'warning' : 'success');
    await onRefreshState();
  };

  const handleAdminReturn = async (maGD) => {
    const res = await fetch('/api/return', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ maGD, ngayTra: getTodayDDMMYYYY() }),
    });
    const data = await res.json();
    if (!data.ok) {
      showToast(data.error || 'Không thể xử lý trả sách!', 'danger');
      return;
    }
    showToast(data.message, data.soNgayTre > 0 ? 'warning' : 'success');
    await onRefreshState();
  };

  const handleApproveWaitlist = async (maDocGia, maSach) => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch('/api/waitlist/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          maDocGia,
          maSach,
          ngayMuon: getTodayDDMMYYYY(),
        }),
      });
      const data = await res.json();
      if (!data.ok) {
        showToast(data.error || 'Không thể xác nhận cho mượn từ danh sách chờ!', 'danger');
        return;
      }
      showToast(data.message, 'success');
      await onRefreshState();
    } finally {
      setBusy(false);
    }
  };

  // === SCR-A4: CAU HINH HE THONG ===
  const handleSaveConfig = async (e) => {
    e.preventDefault();
    if (busy) return;

    const rawStr = String(maxBorrowDaysInput ?? '').trim();
    const parsedDays = Number(rawStr);
    if (!rawStr || !Number.isInteger(parsedDays) || parsedDays < 1) {
      showToast('Số ngày mượn tối đa phải là số nguyên dương (>= 1)!', 'danger');
      return;
    }

    setBusy(true);
    try {
      const res = await fetch('/api/system/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ maxBorrowDays: parsedDays }),
      });
      const data = await res.json();
      if (!data.ok) {
        showToast(data.error || 'Không thể lưu cấu hình!', 'danger');
        return;
      }
      showToast(data.message, 'success');
      await onRefreshState();
    } finally {
      setBusy(false);
    }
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
              Tài khoản hệ thống ({users.length})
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

        <div ref={workspaceBodyRef} className="workspace-body">
          {/* ================= PHAN HE 1: QUAN LY KHO SACH ================= */}
          {activeTab === 'books' && (
            <div className="ws-section-stack">
              <div className="ws-toolbar">
                <div className="ws-toolbar-left">
                  <h3>Quản lý Kho sách ({books.length} đầu sách)</h3>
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
              <form
                ref={bookFormRef}
                className={`ws-inline-form ${editingBook ? 'editing' : ''}`}
                onSubmit={handleBookSubmit}
              >
                {editingBook && (
                  <div className="ws-editing-banner">
                    <span>
                      Đang chỉnh sửa sách <strong>{bookForm.maSach}</strong> — Chỉnh sửa thông tin bên dưới rồi bấm{' '}
                      <strong>Lưu cập nhật</strong>.
                    </span>
                  </div>
                )}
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
                      ref={bookTitleInputRef}
                      type="text"
                      value={bookForm.tenSach}
                      onChange={(e) =>
                        setBookForm({ ...bookForm, tenSach: e.target.value })
                      }
                      placeholder="VD: Clean Code (khong dau)..."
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
                      placeholder="VD: Robert C. Martin (khong dau)..."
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

              {/* Thanh cong cu sap xep nam ngay tren danh sach hien thi, tach biet voi form them sach */}
              <div className="ws-toolbar ws-list-toolbar">
                <div className="ws-toolbar-left">
                  <h3>Danh sách Kho sách ({displayedBooks.length} đầu sách)</h3>
                </div>

                <div ref={sortWrapRef} className="sort-dropdown-wrap">
                  <button
                    type="button"
                    className={`sort-featured-btn ${Number(sortChoice) > 0 ? 'has-sort' : ''}`}
                    onClick={() => setSortDropdownOpen((v) => !v)}
                    title="Sắp xếp danh sách sách theo chiến lược nghiệp vụ (Merge Sort)"
                  >
                    <svg
                      className="sort-btn-icon"
                      viewBox="0 0 20 20"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      aria-hidden="true"
                    >
                      <path
                        d="M6.5 4v12M6.5 16l-3-3M6.5 16l3-3M13.5 16V4M13.5 4l-3 3M13.5 4l3 3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                    <span className="sort-btn-prefix">Sắp xếp:</span>
                    <span className="sort-btn-value">{activeSort.label}</span>
                    <svg viewBox="0 0 12 12" className="caret-icon">
                      <path
                        d="M2.5 4.5 6 8l3.5-3.5"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.6"
                      />
                    </svg>
                  </button>

                  {sortDropdownOpen && (
                    <div className="sort-dropdown-menu">
                      {SORT_STRATEGIES.map((st) => (
                        <button
                          key={st.value}
                          type="button"
                          className={`dropdown-item ${Number(sortChoice) === st.value ? 'active' : ''}`}
                          onClick={() => {
                            if (onSortChange) onSortChange(st.value);
                            setSortDropdownOpen(false);
                          }}
                        >
                          <span>{st.label}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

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
                      <tr
                        key={b.maSach}
                        className={
                          editingBook && bookForm.maSach === b.maSach
                            ? 'ws-row-editing'
                            : ''
                        }
                      >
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

          {/* ================= PHAN HE 2: QUAN LY DOC GIA ================= */}
          {activeTab === 'readers' && (
            <div className="ws-section-stack">
              <div className="ws-toolbar">
                <h3>Quản lý Tài khoản Độc giả &amp; Thủ thư ({users.length})</h3>
              </div>

              <form
                ref={userFormRef}
                className={`ws-inline-form ${editingUser ? 'editing' : ''}`}
                onSubmit={handleUserSubmit}
              >
                {editingUser && (
                  <div className="ws-editing-banner">
                    <span>
                      Đang chỉnh sửa tài khoản <strong>{userForm.maND}</strong> — Chỉnh sửa thông tin bên dưới rồi bấm{' '}
                      <strong>Lưu cập nhật</strong>.
                    </span>
                  </div>
                )}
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
                      ref={userNameInputRef}
                      type="text"
                      value={userForm.hoTen}
                      onChange={(e) =>
                        setUserForm({ ...userForm, hoTen: e.target.value })
                      }
                      placeholder="VD: Nguyen Van A (khong dau)..."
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

              <div className="ws-toolbar">
                <h3>
                  Danh sách tài khoản (
                  {userSearchResult ? `${displayedUsers.length}/${users.length}` : users.length})
                </h3>
                <form className="ws-user-search-form" onSubmit={handleLookupUsers}>
                  <select
                    className="ws-select ws-search-scope-select"
                    aria-label="Chọn hình thức tra cứu tài khoản"
                    title="Chọn hình thức tra cứu trước khi nhập thông tin"
                    value={lookupUserScope}
                    onChange={(e) => handleUserScopeChange(e.target.value)}
                  >
                    {USER_SEARCH_SCOPES.map((sc) => (
                      <option key={sc.value} value={sc.value}>
                        {sc.label}
                      </option>
                    ))}
                  </select>

                  <input
                    ref={userSearchInputRef}
                    type="text"
                    className="ws-search-input"
                    placeholder={activeUserScope.placeholder}
                    value={lookupUserQuery}
                    onChange={(e) => setLookupUserQuery(e.target.value)}
                  />

                  <button type="submit" className="ws-action-btn primary">
                    Tra cứu
                  </button>
                  {userSearchResult && (
                    <button
                      type="button"
                      className="ws-action-btn"
                      onClick={handleResetUserSearch}
                    >
                      Hiển thị tất cả
                    </button>
                  )}
                </form>
              </div>

              {userSearchResult && (
                <div className="active-borrow-notice">
                  <div>
                    <strong>
                      Kết quả tra cứu (
                      {(
                        USER_SEARCH_SCOPES.find((sc) => sc.value === userSearchResult.scope) ||
                        USER_SEARCH_SCOPES[0]
                      ).label}
                      ): Tìm thấy {userSearchResult.users.length} tài khoản
                    </strong>
                    <span>
                      Từ khóa: &ldquo;{userSearchResult.query}&rdquo; · Thuật toán:{' '}
                      {userSearchResult.searchMode === 'HASH_O1'
                        ? 'HashTable O(1)'
                        : 'Tìm kiếm tuyến tính O(n)'}
                    </span>
                  </div>
                </div>
              )}

              <div className="ws-table-wrap">
                <table className="ws-table">
                  <thead>
                    <tr>
                      <th>Mã TK</th>
                      <th>Họ và tên</th>
                      <th>Số điện thoại</th>
                      <th>Vai trò</th>
                      <th>Ca trực</th>
                      <th>Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {displayedUsers.length === 0 ? (
                      <tr>
                        <td colSpan={6} style={{ textAlign: 'center', padding: '20px', opacity: 0.75 }}>
                          Không tìm thấy tài khoản nào phù hợp với điều kiện tra cứu.
                        </td>
                      </tr>
                    ) : (
                      displayedUsers.map((u) => (
                        <tr
                          key={u.maND}
                          className={
                            editingUser && userForm.maND === u.maND
                              ? 'ws-row-editing'
                              : ''
                          }
                        >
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
                          {u.vaiTro === 'ADMIN' ? u.caTruc : '—'}
                        </td>
                        <td>
                          <div className="ws-row-actions">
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
                                });
                                requestAnimationFrame(() => {
                                  if (workspaceBodyRef.current) {
                                    workspaceBodyRef.current.scrollTo({
                                      top: 0,
                                      behavior: 'smooth',
                                    });
                                  } else if (userFormRef.current) {
                                    userFormRef.current.scrollIntoView({
                                      behavior: 'smooth',
                                      block: 'start',
                                    });
                                  }
                                  if (userNameInputRef.current) {
                                    userNameInputRef.current.focus({
                                      preventScroll: true,
                                    });
                                  }
                                });
                              }}
                            >
                              Sửa
                            </button>
                            <button
                              type="button"
                              className="ws-action-btn danger"
                              disabled={
                                (currentUser && currentUser.maND === u.maND) ||
                                (u.vaiTro === 'ADMIN' && adminCount <= 1)
                              }
                              title={
                                currentUser && currentUser.maND === u.maND
                                  ? 'Không thể tự xóa tài khoản đang đăng nhập'
                                  : u.vaiTro === 'ADMIN' && adminCount <= 1
                                  ? 'Không thể xóa Thủ thư cuối cùng của hệ thống'
                                  : 'Xóa tài khoản'
                              }
                              onClick={() => handleDeleteUser(u.maND)}
                            >
                              Xóa
                            </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ================= PHAN HE 3: MUON / TRA & HANG DOI ================= */}
          {activeTab === 'borrows' && (() => {
            const maxBorrowDays = config?.maxBorrowDays ?? 14;
            const ngayMuonDisplay = isoToDDMMYYYY(borrowForm.ngayMuon);
            const autoHanTraDisplay = addDaysToIsoDDMMYYYY(borrowForm.ngayMuon, maxBorrowDays);

            return (
              <div className="ws-section-stack">
                {/* Form Lap phieu muon / Dang ky cho (han tra tu dong = ngay muon + so ngay muon toi da) */}
                <form className="ws-form-card" onSubmit={handleCreateBorrow}>
                  <h3>Lập Phiếu Mượn / Đăng Ký Chờ</h3>
                  <p className="ws-form-desc">
                    Nếu sách còn trên kệ sẽ lập phiếu mượn ngay với hạn trả tự động tính bằng ngày mượn + {maxBorrowDays} ngày; nếu hết sách sẽ tự động xếp vào danh sách đặt chờ.
                  </p>

                  <div className="ws-form-row">
                    <label className="form-field">
                      <span>Chọn Độc giả</span>
                      <select
                        className="ws-select"
                        value={borrowForm.maDocGia}
                        onChange={(e) => {
                          setBorrowFormError('');
                          setBorrowForm({
                            ...borrowForm,
                            maDocGia: e.target.value,
                          });
                        }}
                      >
                        {readerList.map((r) => (
                          <option key={r.maND} value={r.maND}>
                            {r.maND} — {r.hoTen}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="form-field flex-2">
                      <span>Chọn Sách</span>
                      <select
                        className="ws-select"
                        value={borrowForm.maSach}
                        onChange={(e) => {
                          setBorrowFormError('');
                          setBorrowForm({
                            ...borrowForm,
                            maSach: e.target.value,
                          });
                        }}
                      >
                        {books.map((b) => (
                          <option key={b.maSach} value={b.maSach}>
                            {b.maSach} — {getDisplayTitle(b)} (Còn {b.soLuongHienCo})
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div className="ws-form-row">
                    <label className="form-field">
                      <span>
                        Ngày mượn{' '}
                        <small className="ws-date-badge">
                          {ngayMuonDisplay || 'Chưa chọn'}
                        </small>
                      </span>
                      <input
                        type="date"
                        className="ws-date-input"
                        min="1900-01-01"
                        max="9999-12-31"
                        value={borrowForm.ngayMuon}
                        onChange={(e) => {
                          setBorrowFormError('');
                          setBorrowForm({
                            ...borrowForm,
                            ngayMuon: e.target.value,
                          });
                        }}
                        required
                      />
                    </label>

                    <label className="form-field">
                      <span>
                        Hạn trả dự kiến{' '}
                        <small className="ws-date-badge">
                          +{maxBorrowDays} ngày
                        </small>
                      </span>
                      <input
                        type="text"
                        className="ws-readonly-date"
                        value={autoHanTraDisplay || 'Chưa xác định'}
                        readOnly
                        tabIndex={-1}
                        title={`Tự động tính = Ngày mượn + ${maxBorrowDays} ngày mượn tối đa`}
                      />
                    </label>

                    <div className="ws-form-btns">
                      <button type="submit" className="primary-gold-btn">
                        Lập phiếu mượn sách
                      </button>
                    </div>
                  </div>

                  {borrowFormError && (
                    <div className="form-error-msg">{borrowFormError}</div>
                  )}
                </form>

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
                                Nhận trả sách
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
                          <th>Trạng thái sách</th>
                          <th>Thao tác</th>
                        </tr>
                      </thead>
                      <tbody>
                        {waitQueue.map((q, idx) => {
                          const waitedBook = books.find((b) => b.maSach === q.maSach);
                          const waitedReader = users.find((u) => u.maND === q.maDocGia);
                          const availableCopies = waitedBook ? Number(waitedBook.soLuongHienCo || 0) : 0;
                          const isBookAvailable = availableCopies > 0;
                          let bookQueueRank = 0;
                          for (let i = 0; i < idx; i++) {
                            if (waitQueue[i].maSach === q.maSach) {
                              bookQueueRank += 1;
                            }
                          }
                          const canApprove = isBookAvailable && bookQueueRank < availableCopies;

                          return (
                            <tr key={`${q.maDocGia}-${q.maSach}-${idx}`}>
                              <td className="mono-cell">#{idx + 1}</td>
                              <td>
                                <strong>{q.maDocGia}</strong>
                                {waitedReader && (
                                  <div className="sub-cell">{waitedReader.hoTen}</div>
                                )}
                              </td>
                              <td>
                                <span className="mono-cell">{q.maSach}</span>
                                {waitedBook && (
                                  <div className="sub-cell">{getDisplayTitle(waitedBook)}</div>
                                )}
                              </td>
                              <td>{q.ngayDangKy}</td>
                              <td>
                                {isBookAvailable ? (
                                  <span className="stock-status-pill stock-available">
                                    Sách đã rảnh (Còn {availableCopies})
                                  </span>
                                ) : (
                                  <span className="stock-status-pill stock-out">
                                    Đang hết sách
                                  </span>
                                )}
                              </td>
                              <td>
                                {canApprove ? (
                                  <button
                                    type="button"
                                    className="ws-action-btn primary"
                                    disabled={busy}
                                    onClick={() => handleApproveWaitlist(q.maDocGia, q.maSach)}
                                  >
                                    Xác nhận cho mượn
                                  </button>
                                ) : isBookAvailable ? (
                                  <span className="sub-cell">Chờ lượt ưu tiên trước</span>
                                ) : (
                                  <span className="sub-cell">Đang chờ sách trống</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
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
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
            );
          })()}

          {/* ================= PHAN HE 4: CAU HINH & LICH SU THAO TAC ================= */}
          {activeTab === 'system' && (
            <div className="ws-section-stack">
              <form className="ws-form-card" onSubmit={handleSaveConfig}>
                <h3>Tham số Cấu hình Thư viện</h3>
                <p className="ws-form-desc">
                  Điều chỉnh số ngày mượn tối đa và lưu trực tiếp vào hệ thống.
                </p>

                <div className="ws-form-row">
                  <label className="form-field">
                    <span>Số ngày mượn tối đa</span>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={maxBorrowDaysInput}
                      onChange={(e) => setMaxBorrowDaysInput(e.target.value)}
                      required
                    />
                  </label>

                  <div className="ws-form-btns">
                    <button type="submit" className="primary-gold-btn" disabled={busy}>
                      Lưu cấu hình hệ thống
                    </button>
                  </div>
                </div>
              </form>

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
