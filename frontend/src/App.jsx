import React, { useCallback, useEffect, useMemo, useState } from 'react';
import HeaderSection from './components/HeaderSection.jsx';
import HeroBookshelf3D from './components/HeroBookshelf3D.jsx';
import BookListSection from './components/BookListSection.jsx';
import FooterSection from './components/FooterSection.jsx';
import BookDetailModal from './components/BookDetailModal.jsx';
import LoginModal from './components/LoginModal.jsx';
import { getDisplayTitle } from './utils/bookArtGenerator.js';

// Ham bo dau tieng Viet de ho tro tim kiem ca co dau lan khong dau
function normalizeVi(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

export default function App() {
  // 1. Quan ly Dual Theme: 'dark' (Mac dinh - Gold/Obsidian) <-> 'light' ("Bat den" - Paper/Cobalt)
  const [theme, setTheme] = useState(() => {
    return localStorage.getItem('aurelia-theme') || 'dark';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('aurelia-theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  // 2. Trang thai du lieu dong bo tu C++ Backend qua Node Bridge (/api/*)
  const [appState, setAppState] = useState({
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
  });

  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [sortChoice, setSortChoice] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchScope, setSearchScope] = useState('title'); // 'title' | 'author' | 'id'

  // Tai khoan dang nhap hien tai (ThuThu hoac DocGia)
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const saved = localStorage.getItem('aurelia-user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  // Modal chi tiet sach & Modal dang nhap
  const [selectedBookCode, setSelectedBookCode] = useState(null);
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((text, type = 'info') => {
    setToast({ text, type });
    setTimeout(() => {
      setToast((cur) => (cur?.text === text ? null : cur));
    }, 5200);
  }, []);

  // Nap du lieu tu C++ Backend
  const fetchCppState = useCallback(
    async (sortVal = sortChoice) => {
      try {
        const params = new URLSearchParams();
        params.set('sort', String(sortVal));
        const res = await fetch(`/api/state?${params.toString()}`);
        const data = await res.json();
        if (data.ok) {
          setAppState(data);
          setCurrentUser((prev) => {
            if (!prev) return null;
            const refreshed = data.users.find((u) => u.maND === prev.maND);
            if (refreshed) {
              localStorage.setItem('aurelia-user', JSON.stringify(refreshed));
              return refreshed;
            }
            return prev;
          });
        }
      } catch (err) {
        console.error('Loi ket noi C++ Bridge:', err);
      }
    },
    [sortChoice]
  );

  useEffect(() => {
    fetchCppState(sortChoice);
  }, [sortChoice, fetchCppState]);

  // Loc danh sach sach theo dung tieu chi duoc chon o dropdown ben phai (Ten sach / Tac gia / Ma sach)
  const searchedBooks = useMemo(() => {
    const q = normalizeVi(searchQuery);
    if (!q) return appState.books;

    return appState.books.filter((book) => {
      if (searchScope === 'id') {
        return normalizeVi(book.maSach).includes(q);
      }
      if (searchScope === 'author') {
        return normalizeVi(book.tacGia).includes(q);
      }
      return (
        normalizeVi(book.tenSach).includes(q) ||
        normalizeVi(getDisplayTitle(book)).includes(q)
      );
    });
  }, [appState.books, searchQuery, searchScope]);

  // Khi nhan Enter trong o tim kiem
  const handleSearchSubmit = async () => {
    const q = searchQuery.trim();
    if (!q) return;

    if (searchScope === 'id') {
      const code = q.toUpperCase();
      const res = await fetch(`/api/lookup?code=${encodeURIComponent(code)}`);
      const data = await res.json();
      if (data.ok && data.type === 'BOOK' && data.book) {
        setSelectedBookCode(data.book.maSach);
        showToast(
          `Đã tìm thấy sách ${data.book.maSach} — ${getDisplayTitle(data.book)} (Kệ ${data.book.viTri})`,
          'success'
        );
        return;
      }
    }

    document
      .getElementById('section-collection')
      ?.scrollIntoView({ behavior: 'smooth' });
  };

  // Danh sach cac theLoai duy nhat tu kho sach
  const categories = useMemo(() => {
    const set = new Set();
    for (const b of appState.topBooks) {
      if (b.theLoai) set.add(b.theLoai);
    }
    for (const b of appState.books) {
      if (b.theLoai) set.add(b.theLoai);
    }
    return Array.from(set);
  }, [appState.topBooks, appState.books]);

  // Lay doi tuong Sach dang mo trong Modal chi tiet
  const activeModalBook = useMemo(() => {
    if (!selectedBookCode) return null;
    return (
      appState.books.find((b) => b.maSach === selectedBookCode) ||
      appState.topBooks.find((b) => b.maSach === selectedBookCode) ||
      null
    );
  }, [selectedBookCode, appState.books, appState.topBooks]);

  // Sinh thong bao nghiep vu thuc te cho Icon Chuong o Section 1
  const notifications = useMemo(() => {
    const list = [];
    if (currentUser && currentUser.vaiTro === 'READER') {
      if (currentUser.tongTienPhat > 0) {
        list.push({
          type: 'danger',
          tag: 'PHÍ QUÁ HẠN',
          text: `Bạn có khoản phí trễ hạn chưa thanh toán: ${currentUser.tongTienPhat.toLocaleString('vi-VN')}đ.`,
        });
      }
      const myBorrows = appState.transactions.filter(
        (t) => t.maDocGia === currentUser.maND && t.trangThai === 'DANG_MUON'
      );
      for (const t of myBorrows) {
        list.push({
          type: 'info',
          tag: `ĐANG MƯỢN · ${t.maGD}`,
          text: `Sách ${t.maSach} · Ngày mượn ${t.ngayMuon} · Hạn trả ${t.hanTra}.`,
        });
      }
      const myQueues = appState.waitQueue.filter(
        (q) => q.maDocGia === currentUser.maND
      );
      for (const q of myQueues) {
        list.push({
          type: 'warning',
          tag: 'ĐANG ĐẶT CHỜ',
          text: `Đang chờ mượn sách ${q.maSach} (đăng ký ngày ${q.ngayDangKy}).`,
        });
      }
    } else {
      const outBooks = appState.topBooks.filter((b) => b.soLuongHienCo === 0);
      for (const b of outBooks) {
        list.push({
          type: 'warning',
          tag: `HẾT SÁCH · ${b.maSach}`,
          text: `${getDisplayTitle(b)} (Kệ ${b.viTri}) hiện đã hết sách trên kệ.`,
        });
      }
      if (appState.waitQueue.length > 0) {
        list.push({
          type: 'info',
          tag: 'DANH SÁCH CHỜ',
          text: `Hiện có ${appState.waitQueue.length} yêu cầu đặt chờ mượn sách từ độc giả.`,
        });
      }
    }
    return list;
  }, [currentUser, appState]);

  // Xu ly Dang nhap
  const handleLogin = async (maND, matKhau) => {
    const res = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ maND, matKhau }),
    });
    const data = await res.json();
    if (!data.ok) {
      throw new Error(data.error || 'Sai mã tài khoản hoặc mật khẩu!');
    }
    setCurrentUser(data.user);
    localStorage.setItem('aurelia-user', JSON.stringify(data.user));
    showToast(`Xin chào ${data.user.hoTen}!`, 'success');
  };

  const handleLogout = () => {
    setCurrentUser(null);
    localStorage.removeItem('aurelia-user');
    showToast('Đã đăng xuất khỏi Aurelia Library.', 'info');
  };

  // Xu ly Muon sach / Dang ky cho
  const handleBorrowBook = async (maDocGia, maSach) => {
    const res = await fetch('/api/borrow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ maDocGia, maSach }),
    });
    const data = await res.json();
    if (!data.ok) {
      showToast(data.error || 'Không thể mượn sách!', 'danger');
      return;
    }
    showToast(
      data.message,
      data.mode === 'QUEUED' ? 'warning' : 'success'
    );
    await fetchCppState(sortChoice);
  };

  // Xu ly Tra sach
  const handleReturnTransaction = async (maGD) => {
    const res = await fetch('/api/return', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ maGD }),
    });
    const data = await res.json();
    if (!data.ok) {
      showToast(data.error || 'Không thể trả sách!', 'danger');
      return;
    }
    showToast(
      data.message,
      data.tienPhat > 0 ? 'warning' : 'success'
    );
    await fetchCppState(sortChoice);
  };

  // Xu ly Xoa sach (ADMIN)
  const handleDeleteBook = async (maSach) => {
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
    setSelectedBookCode(null);
    showToast(data.message, 'success');
    await fetchCppState(sortChoice);
  };

  const handleNavigateSection = (target) => {
    if (target === 'top') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (target === 'collection') {
      document
        .getElementById('section-collection')
        ?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleOpenStage2Info = (screenName) => {
    showToast(
      `Mục "${screenName}" sẽ được hoàn thiện chi tiết ở Chặng 2!`,
      'info'
    );
  };

  return (
    <div id="top" className="aurelia-app">
      {/* Thong bao Toast */}
      {toast && (
        <div className={`aurelia-toast toast-${toast.type}`}>
          <span>{toast.text}</span>
          <button
            type="button"
            className="toast-close"
            onClick={() => setToast(null)}
          >
            ×
          </button>
        </div>
      )}

      {/* SECTION 1 — HEADER / NAVIGATION */}
      <HeaderSection
        theme={theme}
        onToggleTheme={toggleTheme}
        currentUser={currentUser}
        onOpenLogin={() => setLoginModalOpen(true)}
        onLogout={handleLogout}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchScope={searchScope}
        onSearchScopeChange={setSearchScope}
        onSearchSubmit={handleSearchSubmit}
        categories={categories}
        selectedCategory={selectedCategory}
        onSelectCategory={setSelectedCategory}
        notifications={notifications}
        onNavigateSection={handleNavigateSection}
        onOpenStage2Info={handleOpenStage2Info}
      />

      {/* SECTION 2 — TOP 10 BOOKS (INTERACTIVE 3D BOOKSHELF) */}
      <HeroBookshelf3D
        topBooks={appState.topBooks}
        onSelectBook={(book) => setSelectedBookCode(book.maSach)}
      />

      {/* SECTION 3 — BOOK LIST */}
      <BookListSection
        books={searchedBooks}
        categories={categories}
        selectedCategory={selectedCategory}
        onSelectCategory={setSelectedCategory}
        sortChoice={sortChoice}
        onSortChange={setSortChoice}
        searchQuery={searchQuery}
        searchScope={searchScope}
        waitQueue={appState.waitQueue}
        onSelectBook={(book) => setSelectedBookCode(book.maSach)}
      />

      {/* SECTION 4 — FOOTER */}
      <FooterSection
        config={appState.config}
        onScrollTop={() => handleNavigateSection('top')}
      />

      {/* MODAL CHI TIET SACH */}
      {activeModalBook && (
        <BookDetailModal
          book={activeModalBook}
          currentUser={currentUser}
          waitQueue={appState.waitQueue}
          transactions={appState.transactions}
          config={appState.config}
          onClose={() => setSelectedBookCode(null)}
          onBorrowBook={handleBorrowBook}
          onReturnTransaction={handleReturnTransaction}
          onDeleteBook={handleDeleteBook}
          onOpenLogin={() => setLoginModalOpen(true)}
        />
      )}

      {/* MODAL DANG NHAP */}
      <LoginModal
        isOpen={loginModalOpen}
        onClose={() => setLoginModalOpen(false)}
        onLogin={handleLogin}
      />
    </div>
  );
}
