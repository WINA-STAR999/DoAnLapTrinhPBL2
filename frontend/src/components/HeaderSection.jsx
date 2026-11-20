import React, { useState } from 'react';
import { getDisplayGenre } from '../utils/bookArtGenerator.js';

export default function HeaderSection({
  theme,
  onToggleTheme,
  currentUser,
  onOpenLogin,
  onLogout,
  searchQuery,
  onSearchChange,
  searchMode,
  categories = [],
  selectedCategory,
  onSelectCategory,
  notifications = [],
  onNavigateSection,
  onOpenStage2Info,
}) {
  const [catOpen, setCatOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const isLight = theme === 'light';

  return (
    <header className="section-header" role="banner">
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
            <span className="brand-sub">LIBRARY · PBL 2</span>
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
                  <span className="dropdown-badge">All</span>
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
                    <span className="dropdown-badge">{cat}</span>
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
              onClick={() => onOpenStage2Info('SCR-R2: Sách của tôi & Hồ sơ cá nhân')}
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
                      onOpenStage2Info('SCR-A1: Quản lý Kho sách & Undo Stack');
                    }}
                  >
                    <span>Kho sách & Undo Stack</span>
                    <span className="dropdown-badge">SCR-A1</span>
                  </button>
                  <button
                    type="button"
                    className="dropdown-item"
                    onClick={() => {
                      setAdminOpen(false);
                      onOpenStage2Info('SCR-A2: Quản lý Độc giả & Tiền phạt');
                    }}
                  >
                    <span>Độc giả & Tiền phạt</span>
                    <span className="dropdown-badge">SCR-A2</span>
                  </button>
                  <button
                    type="button"
                    className="dropdown-item"
                    onClick={() => {
                      setAdminOpen(false);
                      onOpenStage2Info('SCR-A3: Mượn/Trả & Hàng đợi Queue');
                    }}
                  >
                    <span>Mượn/Trả & Hàng đợi FIFO</span>
                    <span className="dropdown-badge">SCR-A3</span>
                  </button>
                  <button
                    type="button"
                    className="dropdown-item"
                    onClick={() => {
                      setAdminOpen(false);
                      onOpenStage2Info('SCR-A4: Hệ thống, History Stack & Config');
                    }}
                  >
                    <span>Hệ thống, Log & Cấu hình</span>
                    <span className="dropdown-badge">SCR-A4</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </nav>

        {/* 3. Thanh tim kiem toan cuc O(1) HashTable / O(n) Linear (Giua - Phai) */}
        <div className="header-search-wrap">
          <svg className="search-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7">
            <circle cx="9" cy="9" r="6" />
            <path d="m13.5 13.5 4 4" strokeLinecap="round" />
          </svg>
          <input
            type="text"
            className="header-search-input"
            placeholder="Tìm mã BK001 (O(1) Hash) hoặc tên sách, tác giả..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
          />
          {searchQuery && (
            <span
              className="search-algo-tag"
              title={
                searchMode === 'HASH_O1'
                  ? 'Tra cứu trực tiếp O(1) qua HashTable C++'
                  : 'Tìm kiếm tuyến tính O(n) trên DoublyLinkedList C++'
              }
            >
              {searchMode === 'HASH_O1' ? 'Hash O(1)' : 'List O(n)'}
            </span>
          )}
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
        </div>

        {/* 4. Cum tien ich: Bat/Tat den + Chuong thong bao + Tai khoan (Phai) */}
        <div className="header-actions">
          {/* Nut BAT DEN / TAT DEN (Dual Theme Switcher) */}
          <button
            type="button"
            className={`lamp-toggle-btn ${isLight ? 'lamp-on' : 'lamp-off'}`}
            onClick={onToggleTheme}
            title={
              isLight
                ? 'Tắt đèn — Chuyển về Chế độ Tối (Gold / Obsidian)'
                : 'Bật đèn — Chuyển sang Chế độ Sáng (Leon Vasari Paper / Cobalt)'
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
                <>
                  <path
                    d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.8 10.65c.55.46.8 1.15.8 1.85h6c0-.7.25-1.39.8-1.85A6 6 0 0 0 12 3Z"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </>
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
                  <span>Thông báo Nghiệp vụ</span>
                  <span className="popover-count">{notifications.length} mục</span>
                </div>
                <div className="notif-list">
                  {notifications.map((n, i) => (
                    <div key={i} className={`notif-item notif-${n.type}`}>
                      <span className="notif-tag">{n.tag}</span>
                      <p className="notif-text">{n.text}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <span className="header-divider" />

          {/* Icon Tai khoan / Dang nhap SCR-00 */}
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
                              ? 'SCR-A0: Bảng điều khiển Thủ thư'
                              : 'SCR-R2: Sách của tôi & Hồ sơ cá nhân'
                          );
                        }}
                      >
                        <span>
                          {currentUser.vaiTro === 'ADMIN'
                            ? 'Mở Bảng điều khiển Quản trị'
                            : 'Sách đang mượn & Hồ sơ (SCR-R2)'}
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
                title="Đăng nhập Hệ thống (SCR-00)"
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
