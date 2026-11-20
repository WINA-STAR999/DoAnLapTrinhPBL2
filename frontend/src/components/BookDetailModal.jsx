import React, { useState } from 'react';
import {
  getBookArt,
  getDisplayGenre,
  getDisplaySubtitle,
  getDisplayTitle,
} from '../utils/bookArtGenerator.js';

export default function BookDetailModal({
  book,
  currentUser,
  waitQueue = [],
  transactions = [],
  config,
  onClose,
  onBorrowBook,
  onReturnTransaction,
  onDeleteBook,
  onOpenLogin,
}) {
  const [submitting, setSubmitting] = useState(false);

  if (!book) return null;

  const art = getBookArt(book);
  const isOut = book.soLuongHienCo <= 0;
  const bookWaitList = waitQueue.filter((q) => q.maSach === book.maSach);

  // Kiem tra doc gia hien tai co dang muon cuon sach nay hay khong
  const myActiveTrans =
    currentUser && currentUser.vaiTro === 'READER'
      ? transactions.find(
          (t) =>
            t.maDocGia === currentUser.maND &&
            t.maSach === book.maSach &&
            t.trangThai === 'DANG_MUON'
        )
      : null;

  // Kiem tra doc gia hien tai co trong hang doi cho cuon sach nay hay chua
  const myQueuePos =
    currentUser && currentUser.vaiTro === 'READER'
      ? bookWaitList.findIndex((q) => q.maDocGia === currentUser.maND)
      : -1;

  const handleBorrowClick = async () => {
    if (!currentUser) {
      onOpenLogin();
      return;
    }
    setSubmitting(true);
    try {
      await onBorrowBook(currentUser.maND, book.maSach);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReturnClick = async (maGD) => {
    setSubmitting(true);
    try {
      await onReturnTransaction(maGD);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteClick = async () => {
    setSubmitting(true);
    try {
      await onDeleteBook(book.maSach);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card book-detail-modal"
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="modal-close-btn"
          aria-label="Đóng"
          onClick={onClose}
        >
          CLOSE / ĐÓNG ×
        </button>

        <div className="detail-grid">
          {/* Cot trai: Bia & Gay sach 3D */}
          <div className="detail-visual-col">
            <div className="detail-book-showcase">
              <img
                src={art.spineUrl}
                alt={`Gáy sách ${book.maSach}`}
                className="detail-spine-preview"
              />
              <img
                src={art.coverUrl}
                alt={getDisplayTitle(book)}
                className="detail-cover-preview"
              />
            </div>
            <div className="detail-location-banner">
              <span>VỊ TRÍ KỆ LƯU TRỮ</span>
              <strong>{book.viTri}</strong>
              <small>
                Kệ {book.viTri.slice(0, 2)} · Tầng {book.viTri.slice(-1)}
              </small>
            </div>
          </div>

          {/* Cot phai: 11 thuoc tinh cua Sach + Hanh dong nghiep vu */}
          <div className="detail-info-col">
            <div className="detail-badges-row">
              <span className="book-code-badge large">{book.maSach}</span>
              <span className="genre-tag">{getDisplayGenre(book.theLoai)}</span>
              <span
                className={`stock-status-pill ${
                  isOut ? 'stock-out' : 'stock-available'
                }`}
              >
                {isOut
                  ? `Hết sách trên kệ · Hàng đợi (${bookWaitList.length})`
                  : `Còn ${book.soLuongHienCo}/${book.tongSoLuong} cuốn`}
              </span>
            </div>

            <h2 className="detail-title">{getDisplayTitle(book)}</h2>
            <p className="detail-subtitle">{getDisplaySubtitle(book)}</p>

            {/* Bang thuoc tinh chi tiet cua thuc the Sach */}
            <div className="detail-specs-grid">
              <div className="spec-box">
                <span className="spec-label">Tác giả (`tacGia`)</span>
                <strong className="spec-value">{book.tacGia}</strong>
              </div>
              <div className="spec-box">
                <span className="spec-label">Năm xuất bản (`namXB`)</span>
                <strong className="spec-value">{book.namXB}</strong>
              </div>
              <div className="spec-box">
                <span className="spec-label">Vị trí kệ (`viTri`)</span>
                <strong className="spec-value mono">{book.viTri}</strong>
              </div>
              <div className="spec-box">
                <span className="spec-label">Lượt mượn (`soLuotMuon`)</span>
                <strong className="spec-value">{book.soLuotMuon} lượt</strong>
              </div>
              <div className="spec-box">
                <span className="spec-label">Tồn kho (`soLuongHienCo/tongSL`)</span>
                <strong className="spec-value">
                  {book.soLuongHienCo} / {book.tongSoLuong} cuốn
                </strong>
              </div>
              <div className="spec-box">
                <span className="spec-label">Thời hạn mượn tối đa</span>
                <strong className="spec-value">
                  {config?.maxBorrowDays || 14} ngày
                </strong>
              </div>
            </div>

            {/* Hien thi hang doi FIFO waitQueue neu co nguoi dang cho */}
            {bookWaitList.length > 0 && (
              <div className="detail-waitqueue-box">
                <div className="wq-title">
                  <span>Hàng đợi FIFO (`std::queue&lt;YeuCauMuon&gt;`)</span>
                  <strong>{bookWaitList.length} độc giả đang chờ</strong>
                </div>
                <div className="wq-chips">
                  {bookWaitList.map((item, idx) => (
                    <span key={idx} className="wq-chip">
                      #{idx + 1} · {item.maDocGia} ({item.ngayDangKy})
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Khu vuc nut hanh dong theo vai tro READER / ADMIN */}
            <div className="detail-actions-bar">
              {!currentUser && (
                <button
                  type="button"
                  className="primary-gold-btn"
                  onClick={onOpenLogin}
                >
                  Đăng nhập để Mượn sách hoặc Đăng ký Hàng đợi FIFO
                </button>
              )}

              {currentUser && currentUser.vaiTro === 'READER' && (
                <>
                  {myActiveTrans ? (
                    <div className="active-borrow-notice">
                      <div>
                        <strong>
                          Bạn đang mượn sách này (Phiếu {myActiveTrans.maGD})
                        </strong>
                        <span>
                          Ngày mượn: {myActiveTrans.ngayMuon} · Hạn trả:{' '}
                          {myActiveTrans.hanTra}
                        </span>
                      </div>
                      <button
                        type="button"
                        className="primary-gold-btn"
                        disabled={submitting}
                        onClick={() => handleReturnClick(myActiveTrans.maGD)}
                      >
                        {submitting ? 'Đang xử lý...' : 'Trả sách ngay'}
                      </button>
                    </div>
                  ) : myQueuePos >= 0 ? (
                    <div className="active-borrow-notice queued">
                      <div>
                        <strong>
                          Bạn đang ở vị trí #{myQueuePos + 1} trong Hàng đợi FIFO
                        </strong>
                        <span>
                          Hệ thống sẽ tự động cấp sách ngay khi có độc giả trả sách!
                        </span>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="primary-gold-btn"
                      disabled={submitting}
                      onClick={handleBorrowClick}
                    >
                      {submitting
                        ? 'Đang gửi tới C++ Backend...'
                        : isOut
                        ? `Hết sách — Đăng ký Hàng đợi FIFO (#${bookWaitList.length + 1})`
                        : `Mượn sách ngay (${currentUser.maND})`}
                    </button>
                  )}
                </>
              )}

              {currentUser && currentUser.vaiTro === 'ADMIN' && (
                <div className="admin-detail-actions">
                  <button
                    type="button"
                    className="danger-outline-btn"
                    disabled={
                      submitting || book.soLuongHienCo < book.tongSoLuong
                    }
                    title={
                      book.soLuongHienCo < book.tongSoLuong
                        ? 'Không thể xóa sách đang có độc giả mượn (soLuongHienCo < tongSoLuong)'
                        : 'Xóa sách khỏi BookRepository'
                    }
                    onClick={handleDeleteClick}
                  >
                    {book.soLuongHienCo < book.tongSoLuong
                      ? 'Đang có người mượn (Khóa xóa)'
                      : 'Xóa sách (SCR-A1)'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
