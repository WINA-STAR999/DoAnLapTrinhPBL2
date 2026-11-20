import React, { useState } from 'react';
import {
  getBookArt,
  getDisplayGenre,
  getDisplayTitle,
} from '../utils/bookArtGenerator.js';

const SORT_STRATEGIES = [
  { value: 0, label: 'Mặc định (Thứ tự Kho)' },
  { value: 1, label: 'Tên sách A → Z (MergeSort)' },
  { value: 2, label: 'Tác giả A → Z (MergeSort)' },
  { value: 3, label: 'Năm xuất bản Mới nhất (MergeSort)' },
  { value: 4, label: 'Tồn kho Nhiều nhất (MergeSort)' },
  { value: 5, label: 'Lượt mượn Cao nhất (MergeSort)' },
];

export default function BookListSection({
  books = [],
  categories = [],
  selectedCategory = 'ALL',
  onSelectCategory,
  sortChoice = 0,
  onSortChange,
  searchQuery = '',
  searchMode = 'ALL',
  waitQueue = [],
  onSelectBook,
}) {
  const [sortDropdownOpen, setSortDropdownOpen] = useState(false);

  // Loc theo the loai tren danh sach sach da qua tim kiem & MergeSort tu C++
  const visibleBooks =
    selectedCategory === 'ALL'
      ? books
      : books.filter((b) => b.theLoai === selectedCategory);

  const primaryCats = categories.slice(0, 4);

  // Dem so luong doc gia dang cho trong waitQueue cho tung maSach
  const getWaitCount = (maSach) =>
    waitQueue.filter((q) => q.maSach === maSach).length;

  const currentSortLabel =
    SORT_STRATEGIES.find((s) => s.value === Number(sortChoice))?.label ||
    'Sắp xếp (MergeSort)';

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
              Hiển thị <strong>{visibleBooks.length}</strong> đầu sách từ{' '}
              <code>DoublyLinkedList&lt;Sach&gt;</code>
              {searchQuery && (
                <span className="search-status-inline">
                  {' '}
                  · Từ khóa: <em>"{searchQuery}"</em> (
                  {searchMode === 'HASH_O1'
                    ? 'Tra cứu HashTable O(1)'
                    : 'Duyệt tuyến tính O(n)'}
                  )
                </span>
              )}
            </p>
          </div>

          {/* Cum pill loc The loai + Dropdown MergeSort (Ben phai) */}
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
            </div>

            {/* Bo chon Sap xep MergeSort + ISortStrategy */}
            <div
              className="sort-dropdown-wrap"
              onMouseLeave={() => setSortDropdownOpen(false)}
            >
              <button
                type="button"
                className={`cat-pill sort-trigger-pill ${sortChoice > 0 ? 'sort-active' : ''}`}
                onClick={() => setSortDropdownOpen((v) => !v)}
              >
                <span>{sortChoice > 0 ? currentSortLabel : 'Sắp xếp ∨'}</span>
              </button>

              {sortDropdownOpen && (
                <div className="sort-dropdown-menu">
                  <div className="sort-menu-caption">
                    THUẬT TOÁN IN-PLACE MERGE SORT O(n log n)
                  </div>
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
                      {st.value > 0 && (
                        <span className="dropdown-badge">Case {st.value}</span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Luoi danh sach sach (5 cot tren Desktop, the ngang 2 cot nhu anh tham chieu) */}
        {visibleBooks.length === 0 ? (
          <div className="empty-books-state">
            <p>Không tìm thấy đầu sách nào khớp với điều kiện tra cứu hiện tại.</p>
            <button
              type="button"
              className="cat-pill active"
              onClick={() => onSelectCategory('ALL')}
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
                    />
                    <span className="book-shelf-overlay" title={`Vị trí kệ ${book.viTri}`}>
                      {book.viTri}
                    </span>
                  </div>

                  {/* Cot phai: Thong tin Sach (3 hang) */}
                  <div className="book-card-info">
                    {/* Hang tren: Ten sach (Trai) + Nhan ma sach BKxxx (Phai - thay cho Bookmark) */}
                    <div className="book-card-top-row">
                      <h3 className="book-card-title" title={getDisplayTitle(book)}>
                        {getDisplayTitle(book)}
                      </h3>
                      <span
                        className="book-code-badge"
                        title={`Mã định danh sách: ${book.maSach} (Tra cứu O(1) HashTable)`}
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

                    {/* Hang duoi: Luot muon + Trang thai ton kho / Hang doi FIFO */}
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
