import React, { useCallback, useEffect, useMemo, useState } from 'react';
import HeaderSection from './components/HeaderSection.jsx';
import HeroBookshelf3D from './components/HeroBookshelf3D.jsx';
import BookListSection from './components/BookListSection.jsx';
import FooterSection from './components/FooterSection.jsx';
import BookDetailModal from './components/BookDetailModal.jsx';
import LoginModal from './components/LoginModal.jsx';
import ReaderPortalModal from './components/ReaderPortalModal.jsx';
import AdminPortalModal from './components/AdminPortalModal.jsx';
import { getDisplayTitle } from './utils/bookArtGenerator.js';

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

  // 2. Trang thai du lieu dong bo tu C++ BLL qua Node Bridge (/api/*)
  const [appState, setAppState] = useState({
    config: {
      maxBorrowDays: 14,
      hashTableSize: 101,
      minYear: 1900,
      maxYear: 2026,
      undoCount: 0,
    },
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
  const [isLoading, setIsLoading] = useState(true);

  // Tai khoan dang nhap hien tai (ThuThu hoac DocGia)
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const saved = localStorage.getItem('aurelia-user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  // Modals: Chi tiet sach, Dang nhap, Khu vuc Doc gia (SCR-R2), Khu vuc Thu thu (SCR-A1..A4)
  const [selectedBookCode, setSelectedBookCode] = useState(null);
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [readerPortalOpen, setReaderPortalOpen] = useState(false);
  const [readerInitialTab, setReaderInitialTab] = useState('borrows');
  const [adminPortalOpen, setAdminPortalOpen] = useState(false);
  const [adminInitialTab, setAdminInitialTab] = useState('books');
  const [adminEditBook, setAdminEditBook] = useState(null);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((text, type = 'info') => {
    setToast({ text, type });
    setTimeout(() => {
      setToast((cur) => (cur?.text === text ? null : cur));
    }, 5200);
  }, []);

  // Nap du lieu tu C++ BLL (ket noi truc tiep sap xep va 3 ham tim kiem theo truong cua BookService)
  const fetchCppState = useCallback(
    async (
      sortVal = sortChoice,
      queryVal = searchQuery,
      scopeVal = searchScope
    ) => {
      try {
        const params = new URLSearchParams();
        params.set('sort', String(sortVal));
        if (String(queryVal || '').trim() !== '') {
          params.set('q', String(queryVal).trim());
          params.set('scope', String(scopeVal || 'title'));
        }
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
        console.error('Loi ket noi C++ BLL Bridge:', err);
      } finally {
        setIsLoading(false);
      }
    },
    [sortChoice, searchQuery, searchScope]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchCppState(sortChoice, searchQuery, searchScope);
    }, 150);
    return () => clearTimeout(timer);
  }, [sortChoice, searchQuery, searchScope, fetchCppState]);

  // Tu dong dang xuat neu tai khoan dang dang nhap khong con ton tai trong data.users
  useEffect(() => {
    if (isLoading || !currentUser || appState.users.length === 0) return;
    const stillExists = appState.users.some((u) => u.maND === currentUser.maND);
    if (!stillExists) {
      const removedId = currentUser.maND;
      setCurrentUser(null);
      setReaderPortalOpen(false);
      setAdminPortalOpen(false);
      localStorage.removeItem('aurelia-user');
      showToast(
        `Tài khoản ${removedId} không còn tồn tại trong hệ thống. Đã tự động đăng xuất!`,
        'warning'
      );
    }
  }, [appState.users, currentUser, isLoading, showToast]);

  // Nhan phim Escape de dong nhanh hop thoai dang mo o tren cung
  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key !== 'Escape') return;
      if (loginModalOpen) {
        setLoginModalOpen(false);
      } else if (selectedBookCode) {
        setSelectedBookCode(null);
      } else if (readerPortalOpen) {
        setReaderPortalOpen(false);
      } else if (adminPortalOpen) {
        setAdminPortalOpen(false);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [loginModalOpen, selectedBookCode, readerPortalOpen, adminPortalOpen]);

  // Khi nhan Enter trong o tim kiem: goi tra cuu nhanh O(1) qua /api/lookup neu dang tim theo Ma
  const handleSearchSubmit = async () => {
    const q = searchQuery.trim();
    if (!q) return;

    if (searchScope === 'id') {
      try {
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
        if (data.ok && data.type === 'TRANS' && data.transaction) {
          const t = data.transaction;
          showToast(
            `Phiếu mượn ${t.maGD}: Độc giả ${t.maDocGia} · Sách ${t.maSach} · Hạn trả ${t.hanTra} (${t.trangThai === 'DANG_MUON' ? 'Đang mượn' : 'Đã trả'})`,
            'info'
          );
          return;
        }
        showToast(data.error || `Không tìm thấy mã: ${code}`, 'warning');
      } catch (err) {
        showToast(err.message || 'Lỗi tra cứu mã!', 'danger');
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
        const readyWaitCount = appState.waitQueue.filter((q) => {
          const matched = appState.books.find((b) => b.maSach === q.maSach);
          return matched && matched.soLuongHienCo > 0;
        }).length;
        list.push({
          type: readyWaitCount > 0 ? 'success' : 'info',
          tag: 'DANH SÁCH CHỜ',
          text:
            readyWaitCount > 0
              ? `Có ${readyWaitCount}/${appState.waitQueue.length} yêu cầu đặt chờ đã có sách rảnh, chờ Thủ thư xác nhận cho mượn.`
              : `Hiện có ${appState.waitQueue.length} yêu cầu đặt chờ mượn sách từ độc giả.`,
        });
      }
    }
    return list;
  }, [currentUser, appState]);

  // Xu ly Dang nhap qua ReaderService::authenticate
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
    setReaderPortalOpen(false);
    setAdminPortalOpen(false);
    localStorage.removeItem('aurelia-user');
    showToast('Đã đăng xuất khỏi Aurelia Library.', 'info');
  };

  // Xu ly Muon sach / Dang ky cho qua BorrowService::borrowBook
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
    await fetchCppState(sortChoice, searchQuery, searchScope);
  };

  // Xu ly Xoa sach qua BookService::deleteBook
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
    await fetchCppState(sortChoice, searchQuery, searchScope);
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

  // Mo cac phan he Chang 2 (SCR-R2 cho Doc gia & SCR-A1..A4 cho Thu thu)
  const handleOpenStage2Screen = (screenName) => {
    if (!currentUser) {
      setLoginModalOpen(true);
      return;
    }
    if (currentUser.vaiTro === 'READER') {
      if (screenName.includes('Hồ sơ')) {
        setReaderInitialTab('profile');
      } else {
        setReaderInitialTab('borrows');
      }
      setReaderPortalOpen(true);
      return;
    }
    // Phan luong 4 tab cua Thu thu
    if (screenName.includes('Độc giả') || screenName.includes('Tài khoản')) {
      setAdminInitialTab('readers');
    } else if (screenName.includes('Mượn/Trả')) {
      setAdminInitialTab('borrows');
    } else if (screenName.includes('Nhật ký') || screenName.includes('Cấu hình')) {
      setAdminInitialTab('system');
    } else {
      setAdminInitialTab('books');
    }
    setAdminPortalOpen(true);
  };

  const handleEditBookFromDetail = (book) => {
    setSelectedBookCode(null);
    setAdminInitialTab('books');
    setAdminEditBook(book);
    setAdminPortalOpen(true);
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
        selectedCategory={selectedCategory}
        onSelectCategory={setSelectedCategory}
        notifications={notifications}
        onNavigateSection={handleNavigateSection}
        onOpenStage2Info={handleOpenStage2Screen}
      />

      {/* SECTION 2 — TOP 10 BOOKS (INTERACTIVE 3D BOOKSHELF) */}
      <HeroBookshelf3D
        topBooks={appState.topBooks}
        onSelectBook={(book) => setSelectedBookCode(book.maSach)}
      />

      {/* SECTION 3 — BOOK LIST */}
      <BookListSection
        books={appState.books}
        isLoading={isLoading}
        categories={categories}
        selectedCategory={selectedCategory}
        onSelectCategory={setSelectedCategory}
        onResetFilters={() => {
          setSelectedCategory('ALL');
          setSearchQuery('');
        }}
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
          onEditBook={handleEditBookFromDetail}
          onDeleteBook={handleDeleteBook}
          onOpenLogin={() => setLoginModalOpen(true)}
        />
      )}

      {/* MODAL DANG NHAP (SCR-00) */}
      <LoginModal
        isOpen={loginModalOpen}
        onClose={() => setLoginModalOpen(false)}
        onLogin={handleLogin}
      />

      {/* CHANG 2: KHU VUC DOC GIA (SCR-R2: SACH CUA TOI & HO SO CA NHAN) */}
      <ReaderPortalModal
        isOpen={readerPortalOpen}
        initialTab={readerInitialTab}
        onClose={() => setReaderPortalOpen(false)}
        currentUser={currentUser}
        books={appState.books}
        transactions={appState.transactions}
        waitQueue={appState.waitQueue}
        historyStack={appState.historyStack}
        onRefreshState={() => fetchCppState(sortChoice, searchQuery, searchScope)}
        onUpdateCurrentUser={(u) => {
          setCurrentUser(u);
          localStorage.setItem('aurelia-user', JSON.stringify(u));
        }}
        showToast={showToast}
      />

      {/* CHANG 2: BANG DIEU KHIEN QUAN TRI THU THU (SCR-A1 -> SCR-A4) */}
      <AdminPortalModal
        isOpen={adminPortalOpen}
        initialTab={adminInitialTab}
        editBookRequest={adminEditBook}
        onClearEditBookRequest={() => setAdminEditBook(null)}
        onClose={() => setAdminPortalOpen(false)}
        currentUser={currentUser}
        config={appState.config}
        books={appState.books}
        users={appState.users}
        transactions={appState.transactions}
        waitQueue={appState.waitQueue}
        historyStack={appState.historyStack}
        sortChoice={sortChoice}
        onSortChange={setSortChoice}
        onRefreshState={() =>
          fetchCppState(sortChoice, searchQuery, searchScope)
        }
        showToast={showToast}
      />
    </div>
  );
}
