import React, { useEffect, useRef, useState } from 'react';
import { getDisplayGenre } from '../utils/bookArtGenerator.js';

const SEARCH_SCOPES = [
  {
    value: 'title',
    label: 'Tên sách',
    placeholder: 'Nhập tên sách cần tìm...',
  },
  {
    value: 'author',
    label: 'Tác giả',
    placeholder: 'Nhập tên tác giả...',
  },
  {
    value: 'id',
    label: 'Mã sách',
    placeholder: 'Nhập mã sách (VD: BK001)...',
  },
];

export default function HeaderSection({
  theme,
  onToggleTheme,
  currentUser,
  onOpenLogin,
  onLogout,
  searchQuery,
  onSearchChange,
  searchScope,
  onSearchScopeChange,
  onSearchSubmit,
  categories = [],
  selectedCategory,
  onSelectCategory,
  notifications = [],
  onNavigateSection,
  onOpenStage2Info,
}) {
  const headerRef = useRef(null);
  const [catOpen, setCatOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [scopeOpen, setScopeOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const closeAllMenus = () => {
    setCatOpen(false);
    setAdminOpen(false);
    setScopeOpen(false);
    setNotifOpen(false);
    setUserMenuOpen(false);
  };

  // Dong tat ca dropdown / popover khi click ra ngoai Header hoac nhan phim Esc
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (headerRef.current && !headerRef.current.contains(e.target)) {
        closeAllMenus();
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') closeAllMenus();
    };
    document.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const isLight = theme === 'light';
  const activeScope =
    SEARCH_SCOPES.find((s) => s.value === searchScope) || SEARCH_SCOPES[0];

  const handleFormSubmit = (e) => {
    e.preventDefault();
    if (onSearchSubmit) onSearchSubmit();
  };

  return (
    <header ref={headerRef} className="section-header" role="banner">
      <div className="container-main header-inner">
        {/* 1. Cum thuong hieu AURELIA LIBRARY (Trai) */}
        <a
          href="#top"
          className="brand-cluster"
          onClick={(e) => {
            e.preventDefault();
            onSelectCategory('ALL');
            onSearchChange('');
            onNavigateSection('top');
          }}
        >
          <div className="brand-icon" aria-hidden="true">
            <svg viewBox="0 0 36 30" fill="none" stroke="currentColor" strokeWidth="1.9">
              <path
                d="M18 6.5C14.5 3.8 8.5 3 3 4.2v19.5c5.5-1.2 11.5-.4 15 2.3 3.5-2.7 9.5-3.5 15-2.3V4.2c-5.5-1.2-11.5-.4-15 2.3Z"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path d="M18 6.5v19.5" strokeLinecap="round" />
            </svg>
          </div>
          <div className="brand-text">
            <span className="brand-title">Aurelia</span>
            <span className="brand-sub">LIBRARY</span>
          </div>
        </a>

        {/* 2. Thanh dieu huong chinh (Giua - Trai) */}
        <nav className="main-nav" aria-label="Điều hướng chính">
          <button
            type="button"
            className={`nav-link ${selectedCategory === 'ALL' && !searchQuery ? 'active' : ''}`}
            onClick={() => {
              onSelectCategory('ALL');
              onSearchChange('');
              onNavigateSection('top');
            }}
          >
            Trang chủ
          </button>

          <button
            type="button"
            className="nav-link"
            onClick={() => onNavigateSection('collection')}
          >
            Kho sách
          </button>

          {/* Dropdown The loai */}
          <div
            className="nav-dropdown-wrap"
            onMouseEnter={() => setCatOpen(true)}
            onMouseLeave={() => setCatOpen(false)}
          >
            <button
              type="button"
              className={`nav-link has-caret ${selectedCategory !== 'ALL' ? 'active' : ''}`}
              onClick={() => setCatOpen((v) => !v)}
            >
              <span>Thể loại</span>
              <svg viewBox="0 0 12 12" className="caret-icon">
                <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
              </svg>
            </button>
            {catOpen && (
              <div className="nav-dropdown-menu">
                <button
                  type="button"
                  className={`dropdown-item ${selectedCategory === 'ALL' ? 'active' : ''}`}
                  onClick={() => {
                    onSelectCategory('ALL');
                    setCatOpen(false);
                    onNavigateSection('collection');
                  }}
                >
                  <span>Tất cả thể loại</span>
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    className={`dropdown-item ${selectedCategory === cat ? 'active' : ''}`}
                    onClick={() => {
                      onSelectCategory(cat);
                      setCatOpen(false);
                      onNavigateSection('collection');
                    }}
                  >
                    <span>{getDisplayGenre(cat)}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Muc Sach cua toi (Hien thi khi dang nhap READER) */}
          {currentUser && currentUser.vaiTro === 'READER' && (
            <button
              type="button"
              className="nav-link nav-role-pill"
              onClick={() => onOpenStage2Info('Sách của tôi & Hồ sơ cá nhân')}
            >
              Sách của tôi
            </button>
          )}

          {/* Dropdown Quan tri (Hien thi khi dang nhap ADMIN) */}
          {currentUser && currentUser.vaiTro === 'ADMIN' && (
            <div
              className="nav-dropdown-wrap"
              onMouseEnter={() => setAdminOpen(true)}
              onMouseLeave={() => setAdminOpen(false)}
            >
              <button
                type="button"
                className="nav-link has-caret nav-role-pill"
                onClick={() => setAdminOpen((v) => !v)}
              >
                <span>Quản trị</span>
                <svg viewBox="0 0 12 12" className="caret-icon">
                  <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
                </svg>
              </button>
              {adminOpen && (
                <div className="nav-dropdown-menu admin-menu">
                  <button
                    type="button"
                    className="dropdown-item"
                    onClick={() => {
                      setAdminOpen(false);
                      onOpenStage2Info('Quản lý Kho sách');
                    }}
                  >
                    <span>Quản lý Kho sách</span>
                  </button>
                  <button
                    type="button"
                    className="dropdown-item"
                    onClick={() => {
                      setAdminOpen(false);
                      onOpenStage2Info('Quản lý Độc giả & Tiền phạt');
                    }}
                  >
                    <span>Quản lý Độc giả &amp; Tiền phạt</span>
                  </button>
                  <button
                    type="button"
                    className="dropdown-item"
                    onClick={() => {
                      setAdminOpen(false);
                      onOpenStage2Info('Quản lý Mượn/Trả & Hàng đợi');
                    }}
                  >
                    <span>Quản lý Mượn/Trả &amp; Hàng đợi</span>
                  </button>
                  <button
                    type="button"
                    className="dropdown-item"
                    onClick={() => {
                      setAdminOpen(false);
                      onOpenStage2Info('Nhật ký & Cấu hình Hệ thống');
                    }}
                  >
                    <span>Nhật ký &amp; Cấu hình Hệ thống</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </nav>

        {/* 3. Cum Tim kiem + Dropdown chon loai (Ten sach / Tac gia / Ma sach) ben phai */}
        <div className="header-search-group">
          <form className="header-search-wrap" onSubmit={handleFormSubmit}>
            <svg className="search-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7">
              <circle cx="9" cy="9" r="6" />
              <path d="m13.5 13.5 4 4" strokeLinecap="round" />
            </svg>
            <input
              type="text"
              className="header-search-input"
              placeholder={activeScope.placeholder}
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                className="search-clear-btn"
                aria-label="Xóa từ khóa"
                onClick={() => onSearchChange('')}
              >
                ×
              </button>
            )}
          </form>

          {/* Muc tha xuong phia ngoai ben phai o tim kiem: Ten sach / Tac gia / Ma sach */}
          <div className="search-scope-wrap">
            <button
              type="button"
              className="search-scope-btn"
              onClick={() => setScopeOpen((v) => !v)}
              title="Chọn tiêu chí tìm kiếm"
            >
              <span>{activeScope.label}</span>
              <svg viewBox="0 0 12 12" className="caret-icon">
                <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
              </svg>
            </button>

            {scopeOpen && (
              <div className="nav-dropdown-menu scope-dropdown-menu">
                {SEARCH_SCOPES.map((sc) => (
                  <button
                    key={sc.value}
                    type="button"
                    className={`dropdown-item ${searchScope === sc.value ? 'active' : ''}`}
                    onClick={() => {
                      onSearchScopeChange(sc.value);
                      setScopeOpen(false);
                    }}
                  >
                    <span>Tìm theo {sc.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* 4. Cum tien ich: Bat/Tat den + Chuong thong bao + Tai khoan (Phai) */}
        <div className="header-actions">
          <button
            type="button"
            className={`lamp-toggle-btn ${isLight ? 'lamp-on' : 'lamp-off'}`}
            onClick={onToggleTheme}
            title={
              isLight
                ? 'Tắt đèn — Chuyển về giao diện Tối'
                : 'Bật đèn — Chuyển sang giao diện Sáng'
            }
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              {isLight ? (
                <>
                  <circle cx="12" cy="12" r="4.5" fill="currentColor" />
                  <path
                    d="M12 2v2.5M12 19.5V22M4.93 4.93l1.77 1.77M17.3 17.3l1.77 1.77M2 12h2.5M19.5 12H22M4.93 19.07l1.77-1.77M17.3 6.7l1.77-1.77"
                    strokeLinecap="round"
                  />
                </>
              ) : (
                <path
                  d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.8 10.65c.55.46.8 1.15.8 1.85h6c0-.7.25-1.39.8-1.85A6 6 0 0 0 12 3Z"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
            </svg>
            <span className="lamp-label">{isLight ? 'Đang bật đèn' : 'Bật đèn'}</span>
          </button>

          <span className="header-divider" />

          {/* Icon Chuong thong bao */}
          <div className="header-popover-wrap">
            <button
              type="button"
              className="icon-action-btn"
              aria-label="Thông báo hệ thống"
              onClick={() => {
                setNotifOpen((v) => !v);
                setUserMenuOpen(false);
              }}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path
                  d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 0 1-3.46 0"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              {notifications.length > 0 && (
                <span className="notif-dot">{notifications.length}</span>
              )}
            </button>

            {notifOpen && (
              <div className="header-popover notif-popover">
                <div className="popover-header">
                  <span>Thông báo Thư viện</span>
                  <span className="popover-count">{notifications.length} mục</span>
                </div>
                <div className="notif-list">
                  {notifications.length === 0 ? (
                    <div className="notif-empty">Hiện không có thông báo mới.</div>
                  ) : (
                    notifications.map((n, i) => (
                      <div key={i} className={`notif-item notif-${n.type}`}>
                        <span className="notif-tag">{n.tag}</span>
                        <p className="notif-text">{n.text}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          <span className="header-divider" />

          {/* Icon Tai khoan / Dang nhap */}
          <div className="header-popover-wrap">
            {currentUser ? (
              <>
                <button
                  type="button"
                  className="user-chip-btn"
                  onClick={() => {
                    setUserMenuOpen((v) => !v);
                    setNotifOpen(false);
                  }}
                >
                  <span className={`role-dot role-${currentUser.vaiTro.toLowerCase()}`} />
                  <span className="user-chip-name">{currentUser.hoTen}</span>
                  <span className="user-chip-code">{currentUser.maND}</span>
                </button>

                {userMenuOpen && (
                  <div className="header-popover user-popover">
                    <div className="user-popover-head">
                      <strong>{currentUser.hoTen}</strong>
                      <span className="user-role-badge">
                        {currentUser.vaiTro === 'ADMIN'
                          ? `THỦ THƯ · ${currentUser.caTruc}`
                          : `ĐỘC GIẢ · Phạt: ${currentUser.tongTienPhat.toLocaleString('vi-VN')}đ`}
                      </span>
                    </div>
                    <div className="user-popover-actions">
                      <button
                        type="button"
                        className="dropdown-item"
                        onClick={() => {
                          setUserMenuOpen(false);
                          onOpenStage2Info(
                            currentUser.vaiTro === 'ADMIN'
                              ? 'Bảng điều khiển Quản trị'
                              : 'Sách đang mượn & Hồ sơ cá nhân'
                          );
                        }}
                      >
                        <span>
                          {currentUser.vaiTro === 'ADMIN'
                            ? 'Bảng điều khiển Quản trị'
                            : 'Sách đang mượn & Hồ sơ'}
                        </span>
                      </button>
                      <button
                        type="button"
                        className="dropdown-item"
                        onClick={() => {
                          setUserMenuOpen(false);
                          onOpenLogin();
                        }}
                      >
                        <span>Đổi tài khoản khác</span>
                      </button>
                      <button
                        type="button"
                        className="dropdown-item danger-item"
                        onClick={() => {
                          setUserMenuOpen(false);
                          onLogout();
                        }}
                      >
                        <span>Đăng xuất</span>
                      </button>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <button
                type="button"
                className="login-trigger-btn"
                onClick={onOpenLogin}
                title="Đăng nhập Hệ thống"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <circle cx="12" cy="8" r="4" />
                  <path d="M5 20c1.5-3.5 4.2-5.5 7-5.5s5.5 2 7 5.5" strokeLinecap="round" />
                </svg>
                <span>Đăng nhập</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
