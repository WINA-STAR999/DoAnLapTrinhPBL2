import React, { useEffect, useRef, useState } from 'react';
import {
  getBookArt,
  getDisplayGenre,
  getDisplayTitle,
} from '../utils/bookArtGenerator.js';

const SORT_STRATEGIES = [
  { value: 0, label: 'Mặc định (Thứ tự kho)' },
  { value: 1, label: 'Tên sách (A → Z)' },
  { value: 2, label: 'Tác giả (A → Z)' },
  { value: 3, label: 'Năm xuất bản (Mới nhất)' },
  { value: 4, label: 'Tồn kho (Nhiều nhất)' },
  { value: 5, label: 'Lượt mượn (Cao nhất)' },
];

export default function BookListSection({
  books = [],
  isLoading = false,
  categories = [],
  selectedCategory = 'ALL',
  onSelectCategory,
  onResetFilters,
  sortChoice = 0,
  onSortChange,
  searchQuery = '',
  searchScope = 'title',
  waitQueue = [],
  onSelectBook,
}) {
  const catWrapRef = useRef(null);
  const sortWrapRef = useRef(null);
  const [catDropdownOpen, setCatDropdownOpen] = useState(false);
  const [sortDropdownOpen, setSortDropdownOpen] = useState(false);

  // Dong menu The loai va Sap xep khi click ra ngoai
  useEffect(() => {
    const handleOutside = (e) => {
      if (catWrapRef.current && !catWrapRef.current.contains(e.target)) {
        setCatDropdownOpen(false);
      }
      if (sortWrapRef.current && !sortWrapRef.current.contains(e.target)) {
        setSortDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  // Loc theo the loai tren danh sach sach
  const visibleBooks =
    selectedCategory === 'ALL'
      ? books
      : books.filter((b) => b.theLoai === selectedCategory);

  const primaryCats = categories.slice(0, 4);

  // Dem so luong doc gia dang cho trong waitQueue cho tung maSach
  const getWaitCount = (maSach) =>
    waitQueue.filter((q) => q.maSach === maSach).length;

  const activeSort =
    SORT_STRATEGIES.find((s) => s.value === Number(sortChoice)) ||
    SORT_STRATEGIES[0];

  const scopeLabel =
    searchScope === 'id'
      ? 'Mã sách'
      : searchScope === 'author'
      ? 'Tác giả'
      : 'Tên sách';

  return (
    <section
      id="section-collection"
      className="section-booklist"
      aria-label="Danh mục Kho sách Thư viện"
    >
      <div className="container-main">
        {/* Hang tieu de & Bo dieu khien loc / sap xep (Tren cung) */}
        <div className="booklist-header">
          <div className="booklist-title-group">
            <h2 className="booklist-title">Khám Phá Kho Sách Thư Viện</h2>
            <p className="booklist-subtitle">
              Hiển thị <strong>{visibleBooks.length}</strong> đầu sách trong kho thư viện
              {searchQuery && (
                <span className="search-status-inline">
                  {' '}
                  · Tìm theo <b>{scopeLabel}</b>: <em>"{searchQuery}"</em>
                </span>
              )}
            </p>
          </div>

          {/* Cum pill loc The loai + Vach ngan + Cum Sap xep noi bat */}
          <div className="booklist-controls">
            <div className="category-pills" role="tablist" aria-label="Lọc theo thể loại">
              <button
                type="button"
                className={`cat-pill ${selectedCategory === 'ALL' ? 'active' : ''}`}
                onClick={() => onSelectCategory('ALL')}
              >
                Tất cả
              </button>
              {primaryCats.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`cat-pill ${selectedCategory === cat ? 'active' : ''}`}
                  onClick={() => onSelectCategory(cat)}
                >
                  {getDisplayGenre(cat)}
                </button>
              ))}
              {selectedCategory !== 'ALL' && !primaryCats.includes(selectedCategory) && (
                <button
                  type="button"
                  className="cat-pill active"
                  onClick={() => onSelectCategory('ALL')}
                  title="Nhấn để bỏ lọc thể loại này"
                >
                  {getDisplayGenre(selectedCategory)} ×
                </button>
              )}
            </div>

            <span className="controls-divider" aria-hidden="true" />

            {/* Dropdown chon The loai ngang hang voi Sap xep */}
            <div ref={catWrapRef} className="sort-dropdown-wrap">
              <button
                type="button"
                className={`sort-featured-btn ${selectedCategory !== 'ALL' ? 'has-sort' : ''}`}
                onClick={() => {
                  setCatDropdownOpen((v) => !v);
                  setSortDropdownOpen(false);
                }}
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
                    d="M3.5 5.5h13M5.5 10h9M7.5 14.5h5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <span className="sort-btn-prefix">Thể loại:</span>
                <span className="sort-btn-value">
                  {selectedCategory === 'ALL' ? 'Tất cả' : getDisplayGenre(selectedCategory)}
                </span>
                <svg viewBox="0 0 12 12" className="caret-icon">
                  <path
                    d="M2.5 4.5 6 8l3.5-3.5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                  />
                </svg>
              </button>

              {catDropdownOpen && (
                <div className="sort-dropdown-menu">
                  <button
                    type="button"
                    className={`dropdown-item ${selectedCategory === 'ALL' ? 'active' : ''}`}
                    onClick={() => {
                      onSelectCategory('ALL');
                      setCatDropdownOpen(false);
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
                        setCatDropdownOpen(false);
                      }}
                    >
                      <span>{getDisplayGenre(cat)}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Cum Sap xep tach rieng va noi bat hon */}
            <div ref={sortWrapRef} className="sort-dropdown-wrap">
              <button
                type="button"
                className={`sort-featured-btn ${sortChoice > 0 ? 'has-sort' : ''}`}
                onClick={() => {
                  setSortDropdownOpen((v) => !v);
                  setCatDropdownOpen(false);
                }}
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
                        onSortChange(st.value);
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
        </div>

        {/* Luoi danh sach sach (5 cot tren Desktop) */}
        {isLoading ? (
          <div className="empty-books-state">
            <p>Đang tải danh mục kho sách...</p>
          </div>
        ) : visibleBooks.length === 0 ? (
          <div className="empty-books-state">
            <p>Không tìm thấy đầu sách nào khớp với điều kiện tra cứu hiện tại.</p>
            <button
              type="button"
              className="cat-pill active"
              onClick={() => {
                if (onResetFilters) {
                  onResetFilters();
                } else {
                  onSelectCategory('ALL');
                }
              }}
            >
              Hiển thị toàn bộ kho sách
            </button>
          </div>
        ) : (
          <div className="book-cards-grid">
            {visibleBooks.map((book) => {
              const art = getBookArt(book);
              const isOut = book.soLuongHienCo <= 0;
              const waitCount = getWaitCount(book.maSach);

              return (
                <article
                  key={book.maSach}
                  className={`book-card ${isOut ? 'is-out-of-stock' : ''}`}
                  onClick={() => onSelectBook && onSelectBook(book)}
                >
                  {/* Cot trai: Anh bia sach */}
                  <div className="book-card-cover-wrap">
                    <img
                      src={art.coverUrl}
                      alt={getDisplayTitle(book)}
                      className="book-card-cover"
                      loading="lazy"
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = '/data/images/covers/default_cover.png';
                      }}
                    />
                    <span className="book-shelf-overlay" title={`Vị trí kệ ${book.viTri}`}>
                      {book.viTri}
                    </span>
                  </div>

                  {/* Cot phai: Thong tin Sach (3 hang) */}
                  <div className="book-card-info">
                    {/* Hang tren: Ten sach (Trai) + Nhan ma sach BKxxx (Phai) */}
                    <div className="book-card-top-row">
                      <h3 className="book-card-title" title={getDisplayTitle(book)}>
                        {getDisplayTitle(book)}
                      </h3>
                      <span
                        className="book-code-badge"
                        title={`Mã sách: ${book.maSach}`}
                      >
                        {book.maSach}
                      </span>
                    </div>

                    {/* Hang giua: Tac gia + Nam XB & Vi tri ke */}
                    <div className="book-card-mid-row">
                      <p className="book-card-author">{book.tacGia}</p>
                      <p className="book-card-location">
                        <span>{book.namXB}</span>
                        <span className="dot-sep">·</span>
                        <span>Kệ {book.viTri}</span>
                      </p>
                    </div>

                    {/* Hang duoi: Luot muon + Trang thai ton kho / Hang doi */}
                    <div className="book-card-bottom-row">
                      <div className="book-borrows-stat" title="Tổng số lượt độc giả đã mượn">
                        <svg
                          className="flame-icon"
                          viewBox="0 0 16 16"
                          fill="currentColor"
                          aria-hidden="true"
                        >
                          <path d="M8.5 1.5c.4 2.2-.8 3.6-1.8 4.8-.9 1.1-1.5 2.1-1.2 3.5.2.9.9 1.7 1.8 2-.4-.8-.3-1.7.3-2.4.6-.7 1.4-1.2 1.7-2.2 1.2.9 2.2 2.3 2.2 3.9 0 2.1-1.6 3.4-3.5 3.4-2.5 0-4.5-1.9-4.5-4.5 0-2.2 1.3-3.9 2.6-5.4.9-1 1.9-2 2.4-3.1Z" />
                        </svg>
                        <span>{book.soLuotMuon} lượt mượn</span>
                      </div>

                      <span
                        className={`stock-status-pill ${
                          isOut ? 'stock-out' : 'stock-available'
                        }`}
                      >
                        {isOut
                          ? `Hết · Chờ (${waitCount})`
                          : `Còn ${book.soLuongHienCo}/${book.tongSoLuong}`}
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
