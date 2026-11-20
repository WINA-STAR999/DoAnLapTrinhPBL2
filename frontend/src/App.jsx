import React, { useCallback, useEffect, useMemo, useState } from 'react';
import HeaderSection from './components/HeaderSection.jsx';
import HeroBookshelf3D from './components/HeroBookshelf3D.jsx';
import BookListSection from './components/BookListSection.jsx';
import FooterSection from './components/FooterSection.jsx';
import BookDetailModal from './components/BookDetailModal.jsx';
import LoginModal from './components/LoginModal.jsx';

export default function App() {
  // 1. Quan ly Dual Theme: 'dark' (Mac dinh - Gold/Obsidian) <-> 'light' ("Bat den" - Leon Vasari Paper/Cobalt)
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

  // Tai khoan dang nhap hien tai (ThuThu hoac DocGia)
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const saved = localStorage.getItem('aurelia-user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  // Modal chi tiet sach & Modal dang nhap SCR-00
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
    async (sortVal = sortChoice, queryVal = searchQuery) => {
      try {
        const params = new URLSearchParams();
        params.set('sort', String(sortVal));
        if (queryVal.trim()) {
          params.set('q', queryVal.trim());
        }
        const res = await fetch(`/api/state?${params.toString()}`);
        const data = await res.json();
        if (data.ok) {
          setAppState(data);
          // Dong bo lai thong tin user hien tai (vi du tongTienPhat)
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
    [sortChoice, searchQuery]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchCppState(sortChoice, searchQuery);
    }, 120);
    return () => clearTimeout(timer);
  }, [sortChoice, searchQuery, fetchCppState]);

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
          tag: 'TIỀN PHẠT',
          text: `Tài khoản ${currentUser.maND} có khoản phạt trễ hạn chưa thanh toán: ${currentUser.tongTienPhat.toLocaleString('vi-VN')}đ.`,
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
          tag: 'HÀNG ĐỢI FIFO',
          text: `Đang chờ sách ${q.maSach} (đăng ký ngày ${q.ngayDangKy}).`,
        });
      }
    } else {
      const outBooks = appState.topBooks.filter((b) => b.soLuongHienCo === 0);
      for (const b of outBooks) {
        list.push({
          type: 'warning',
          tag: `HẾT TỒN KHO · ${b.maSach}`,
          text: `${b.tenSach} (Kệ ${b.viTri}) hiện còn 0/${b.tongSoLuong} cuốn trên kệ.`,
        });
      }
      if (appState.waitQueue.length > 0) {
        list.push({
          type: 'info',
          tag: 'WAITLIST QUEUE',
          text: `Có ${appState.waitQueue.length} yêu cầu đang chờ trong std::queue<YeuCauMuon>.`,
        });
      }
    }
    return list;
  }, [currentUser, appState]);

  // Xu ly Dang nhap SCR-00
  const handleLogin = async (maND, matKhau) => {
    const res = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ maND, matKhau }),
    });
    const data = await res.json();
    if (!data.ok) {
      throw new Error(data.error || 'Sai mã người dùng hoặc mật khẩu!');
    }
    setCurrentUser(data.user);
    localStorage.setItem('aurelia-user', JSON.stringify(data.user));
    showToast(
      `Xin chào ${data.user.hoTen} (${data.user.maND} · ${data.user.vaiTro})!`,
      'success'
    );
  };

  const handleLogout = () => {
    setCurrentUser(null);
    localStorage.removeItem('aurelia-user');
    showToast('Đã đăng xuất khỏi Aurelia Library.', 'info');
  };

  // Xu ly Muon sach / Dang ky Hang doi FIFO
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
    await fetchCppState(sortChoice, searchQuery);
  };

  // Xu ly Tra sach & Tu dong cap cho nguoi dau Hang doi FIFO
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
    await fetchCppState(sortChoice, searchQuery);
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
    await fetchCppState(sortChoice, searchQuery);
  };

  // Xu ly Tra cuu nhanh o Footer Section 4 (BKxxx hoac GDxxx)
  const handleQuickLookup = async (code) => {
    const res = await fetch(`/api/lookup?code=${encodeURIComponent(code)}`);
    const data = await res.json();
    if (!data.ok) {
      showToast(data.error || `Không tìm thấy mã ${code}`, 'danger');
      return;
    }
    if (data.type === 'BOOK' && data.book) {
      setSelectedBookCode(data.book.maSach);
      showToast(
        `Tra cứu O(1) HashTable: ${data.book.maSach} — ${data.book.tenSach} (Kệ ${data.book.viTri})`,
        'success'
      );
    } else if (data.type === 'TRANS' && data.transaction) {
      const t = data.transaction;
      showToast(
        `Phiếu ${t.maGD}: Độc giả ${t.maDocGia} mượn sách ${t.maSach} (${t.ngayMuon} → ${t.hanTra}) · Trạng thái: ${t.trangThai} · Phạt: ${t.tienPhat.toLocaleString('vi-VN')}đ`,
        'info'
      );
    }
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
      `Phân hệ "${screenName}" sẽ được mở rộng chi tiết ở Chặng 2 theo đúng lộ trình đã chốt!`,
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
        searchMode={appState.searchMode}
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

      {/* SECTION 3 — BOOK LIST (KHO SACH, LOC THE LOAI & MERGESORT) */}
      <BookListSection
        books={appState.books}
        categories={categories}
        selectedCategory={selectedCategory}
        onSelectCategory={setSelectedCategory}
        sortChoice={sortChoice}
        onSortChange={setSortChoice}
        searchQuery={searchQuery}
        searchMode={appState.searchMode}
        waitQueue={appState.waitQueue}
        onSelectBook={(book) => setSelectedBookCode(book.maSach)}
      />

      {/* SECTION 4 — FOOTER (QUY DINH CONFIG.INI & TRA CUU NHANH) */}
      <FooterSection
        config={appState.config}
        onQuickLookup={handleQuickLookup}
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

      {/* MODAL DANG NHAP SCR-00 */}
      <LoginModal
        isOpen={loginModalOpen}
        onClose={() => setLoginModalOpen(false)}
        onLogin={handleLogin}
      />
    </div>
  );
}
