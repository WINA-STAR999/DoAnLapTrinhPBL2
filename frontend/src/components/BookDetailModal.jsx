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
  onEditBook,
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

  const handleDeleteClick = async () => {
    if (!window.confirm(`Bạn có chắc chắn muốn xóa sách ${book.maSach} khỏi kho?`)) {
      return;
    }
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
          Đóng ×
        </button>

        <div className="detail-grid">
          {/* Cot trai: Bia & Gay sach 3D */}
          <div className="detail-visual-col">
            <div className="detail-book-showcase">
              <img
                src={art.spineUrl}
                alt={`Gáy sách ${book.maSach}`}
                className="detail-spine-preview"
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src = '/data/images/spines/default_spine.png';
                }}
              />
              <img
                src={art.coverUrl}
                alt={getDisplayTitle(book)}
                className="detail-cover-preview"
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src = '/data/images/covers/default_cover.png';
                }}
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

          {/* Cot phai: Thong tin chi tiet sach + Hanh dong nghiep vu */}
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

            {/* Bang thuoc tinh chi tiet */}
            <div className="detail-specs-grid">
              <div className="spec-box">
                <span className="spec-label">Tác giả</span>
                <strong className="spec-value">{book.tacGia}</strong>
              </div>
              <div className="spec-box">
                <span className="spec-label">Năm xuất bản</span>
                <strong className="spec-value">{book.namXB}</strong>
              </div>
              <div className="spec-box">
                <span className="spec-label">Vị trí kệ</span>
                <strong className="spec-value mono">{book.viTri}</strong>
              </div>
              <div className="spec-box">
                <span className="spec-label">Tổng lượt mượn</span>
                <strong className="spec-value">{book.soLuotMuon} lượt</strong>
              </div>
              <div className="spec-box">
                <span className="spec-label">Số lượng hiện có</span>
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

            {/* Hien thi hang doi cho neu co nguoi dang cho */}
            {bookWaitList.length > 0 && (
              <div className="detail-waitqueue-box">
                <div className="wq-title">
                  <span>Danh sách đặt chờ mượn sách</span>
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

            {/* Khu vuc nut hanh dong theo vai tro (khop 100% AppInterface.cpp goc) */}
            <div className="detail-actions-bar">
              {!currentUser && (
                <button
                  type="button"
                  className="primary-gold-btn"
                  onClick={onOpenLogin}
                >
                  {isOut
                    ? 'Đăng nhập để Đăng ký vào Hàng đợi chờ'
                    : 'Đăng nhập tài khoản (Độc giả / Thủ thư)'}
                </button>
              )}

              {currentUser && currentUser.vaiTro === 'READER' && (
                <>
                  {myActiveTrans ? (
                    <div className="active-borrow-notice">
                      <div>
                        <strong>
                          Bạn đang mượn sách này (Mã phiếu: {myActiveTrans.maGD})
                        </strong>
                        <span>
                          Ngày mượn: {myActiveTrans.ngayMuon} · Hạn trả:{' '}
                          {myActiveTrans.hanTra} · Vui lòng liên hệ Thủ thư tại quầy khi trả sách
                        </span>
                      </div>
                    </div>
                  ) : myQueuePos >= 0 ? (
                    <div className="active-borrow-notice queued">
                      <div>
                        <strong>
                          Bạn đang ở vị trí #{myQueuePos + 1} trong danh sách chờ
                        </strong>
                        <span>
                          {!isOut
                            ? 'Sách hiện đã rảnh trên kệ — vui lòng chờ Thủ thư xác nhận cho mượn!'
                            : 'Thủ thư sẽ xác nhận cấp sách cho bạn ngay khi sách được trả về kệ!'}
                        </span>
                      </div>
                    </div>
                  ) : !isOut ? (
                    <div className="active-borrow-notice">
                      <div>
                        <strong>
                          Sách hiện đang còn {book.soLuongHienCo}/{book.tongSoLuong} cuốn trên kệ tại vị trí {book.viTri}!
                        </strong>
                        <span>
                          Bạn không cần vào hàng đợi chờ — vui lòng trực tiếp liên hệ Thủ thư tại quầy để lập phiếu mượn ngay.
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
                        ? 'Đang xử lý...'
                        : `Hết sách — Đăng ký chờ mượn (Vị trí #${bookWaitList.length + 1})`}
                    </button>
                  )}
                </>
              )}

              {currentUser && currentUser.vaiTro === 'ADMIN' && (
                <div className="admin-detail-actions" style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                  {onEditBook && (
                    <button
                      type="button"
                      className="primary-gold-btn"
                      disabled={submitting}
                      onClick={() => onEditBook(book)}
                    >
                      Chỉnh sửa thông tin sách
                    </button>
                  )}
                  <button
                    type="button"
                    className="danger-outline-btn"
                    disabled={
                      submitting || book.soLuongHienCo < book.tongSoLuong
                    }
                    title={
                      book.soLuongHienCo < book.tongSoLuong
                        ? 'Không thể xóa sách đang có độc giả mượn'
                        : 'Xóa sách khỏi kho thư viện'
                    }
                    onClick={handleDeleteClick}
                  >
                    {book.soLuongHienCo < book.tongSoLuong
                      ? 'Đang có độc giả mượn (Không thể xóa)'
                      : 'Xóa sách khỏi kho'}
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
