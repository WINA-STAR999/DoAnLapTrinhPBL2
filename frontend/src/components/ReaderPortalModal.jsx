import React, { useEffect, useState } from 'react';
import { getDisplayTitle } from '../utils/bookArtGenerator.js';

export default function ReaderPortalModal({
  isOpen,
  initialTab = 'borrows',
  onClose,
  currentUser,
  books = [],
  transactions = [],
  waitQueue = [],
  historyStack = [],
  onRefreshState,
  onUpdateCurrentUser,
  showToast,
}) {
  const [activeTab, setActiveTab] = useState(initialTab); // 'borrows' | 'history' | 'profile'
  const [ticketFilter, setTicketFilter] = useState('');
  const [busyId, setBusyId] = useState('');

  // Form cap nhat ho so
  const [hoTen, setHoTen] = useState(currentUser?.hoTen || '');
  const [soDienThoai, setSoDienThoai] = useState(currentUser?.soDienThoai || '');

  // Form doi mat khau
  const [oldPass, setOldPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');

  // Dong bo thong tin ho so va tab khi doi tai khoan hoac mo lai modal
  useEffect(() => {
    if (isOpen) {
      if (initialTab) setActiveTab(initialTab);
      if (currentUser) {
        setHoTen(currentUser.hoTen || '');
        setSoDienThoai(currentUser.soDienThoai || '');
      }
    }
  }, [isOpen, initialTab, currentUser]);

  if (!isOpen || !currentUser) return null;

  const findBook = (maSach) => books.find((b) => b.maSach === maSach);

  // Loc giao dich cua doc gia hien tai
  const myTransactions = transactions
    .filter((t) => t.maDocGia === currentUser.maND)
    .filter((t) =>
      ticketFilter.trim()
        ? t.maGD.toLowerCase().includes(ticketFilter.trim().toLowerCase()) ||
          t.maSach.toLowerCase().includes(ticketFilter.trim().toLowerCase())
        : true
    );

  const activeBorrows = myTransactions.filter((t) => t.trangThai === 'DANG_MUON');
  const returnedBorrows = myTransactions.filter((t) => t.trangThai === 'DA_TRA');

  // Danh sach dat cho cua doc gia
  const myWaitItems = waitQueue
    .map((q, idx) => ({ ...q, globalPos: idx + 1 }))
    .filter((q) => q.maDocGia === currentUser.maND);

  // Lich su hoat dong ca nhan
  const myHistory = historyStack.filter((h) => h.maDocGia === currentUser.maND);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setBusyId('profile');
    try {
      const res = await fetch('/api/reader/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          maND: currentUser.maND,
          hoTen: hoTen.trim(),
          soDienThoai: soDienThoai.trim(),
        }),
      });
      const data = await res.json();
      if (!data.ok) {
        showToast(data.error || 'Không thể cập nhật hồ sơ!', 'danger');
        return;
      }
      if (data.user && onUpdateCurrentUser) {
        onUpdateCurrentUser(data.user);
      }
      showToast(data.message, 'success');
      if (onRefreshState) await onRefreshState();
    } finally {
      setBusyId('');
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (newPass !== confirmPass) {
      showToast('Mật khẩu xác nhận không khớp!', 'danger');
      return;
    }
    setBusyId('password');
    try {
      const res = await fetch('/api/reader/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          maND: currentUser.maND,
          oldPass,
          newPass,
        }),
      });
      const data = await res.json();
      if (!data.ok) {
        showToast(data.error || 'Không thể đổi mật khẩu!', 'danger');
        return;
      }
      setOldPass('');
      setNewPass('');
      setConfirmPass('');
      showToast(data.message, 'success');
      if (onRefreshState) await onRefreshState();
    } finally {
      setBusyId('');
    }
  };

  const formatHistoryAction = (loai) => {
    switch (loai) {
      case 'MUON_SACH':
        return 'Mượn sách';
      case 'TRA_SACH_DUNG_HAN':
        return 'Trả sách đúng hạn';
      case 'TRA_SACH_TRE':
        return 'Trả sách quá hạn';
      default:
        return loai;
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card workspace-modal"
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="workspace-header">
          <div>
            <span className="workspace-eyebrow">KHU VỰC ĐỘC GIẢ · {currentUser.maND}</span>
            <h2 className="workspace-title">Sách Của Tôi &amp; Hồ Sơ Cá Nhân</h2>
          </div>

          <div className="workspace-tabs">
            <button
              type="button"
              className={`ws-tab-btn ${activeTab === 'borrows' ? 'active' : ''}`}
              onClick={() => setActiveTab('borrows')}
            >
              Sách đang mượn ({activeBorrows.length})
            </button>
            <button
              type="button"
              className={`ws-tab-btn ${activeTab === 'history' ? 'active' : ''}`}
              onClick={() => setActiveTab('history')}
            >
              Lịch sử &amp; Phí quá hạn
            </button>
            <button
              type="button"
              className={`ws-tab-btn ${activeTab === 'profile' ? 'active' : ''}`}
              onClick={() => {
                setHoTen(currentUser.hoTen);
                setSoDienThoai(currentUser.soDienThoai);
                setActiveTab('profile');
              }}
            >
              Hồ sơ &amp; Mật khẩu
            </button>
          </div>

          <button type="button" className="modal-close-btn ws-close" onClick={onClose}>
            Đóng ×
          </button>
        </div>

        {/* Thong ke nhanh cua Doc gia */}
        <div className="ws-summary-strip">
          <div className="ws-stat-card">
            <span>Tài khoản độc giả</span>
            <strong>
              {currentUser.hoTen} ({currentUser.maND})
            </strong>
          </div>
          <div className="ws-stat-card">
            <span>Số điện thoại</span>
            <strong>{currentUser.soDienThoai}</strong>
          </div>
          <div className="ws-stat-card">
            <span>Đang mượn / Đặt chờ</span>
            <strong>
              {activeBorrows.length} cuốn mượn · {myWaitItems.length} đặt chờ
            </strong>
          </div>
          <div
            className={`ws-stat-card ${
              currentUser.tongTienPhat > 0 ? 'stat-danger' : 'stat-ok'
            }`}
          >
            <span>Phí quá hạn chưa thanh toán</span>
            <strong>{currentUser.tongTienPhat.toLocaleString('vi-VN')}đ</strong>
          </div>
        </div>

        <div className="workspace-body">
          {/* TAB 1: SACH DANG MUON & DAT CHO */}
          {activeTab === 'borrows' && (
            <div className="ws-section-stack">
              <div className="ws-toolbar">
                <h3>Phiếu mượn hiện tại ({activeBorrows.length})</h3>
                <input
                  type="text"
                  className="ws-search-input"
                  placeholder="Tìm theo mã phiếu (GD002) hoặc mã sách (BK001)..."
                  value={ticketFilter}
                  onChange={(e) => setTicketFilter(e.target.value)}
                />
              </div>

              {activeBorrows.length === 0 ? (
                <div className="ws-empty-box">
                  Hiện tại bạn không có cuốn sách nào đang mượn.
                </div>
              ) : (
                <div className="ws-table-wrap">
                  <table className="ws-table">
                    <thead>
                      <tr>
                        <th>Mã phiếu</th>
                        <th>Sách mượn</th>
                        <th>Vị trí kệ</th>
                        <th>Ngày mượn</th>
                        <th>Hạn trả</th>
                        <th>Trạng thái</th>
                        <th>Ghi chú hạn trả</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activeBorrows.map((t) => {
                        const b = findBook(t.maSach);
                        const tre = Number(t.soNgayTre || 0);
                        return (
                          <tr key={t.maGD}>
                            <td className="mono-cell">{t.maGD}</td>
                            <td>
                              <strong>{b ? getDisplayTitle(b) : t.maSach}</strong>
                              <div className="sub-cell">{t.maSach}</div>
                            </td>
                            <td className="mono-cell">{b ? b.viTri : '—'}</td>
                            <td>{t.ngayMuon}</td>
                            <td>{t.hanTra}</td>
                            <td>
                              <span className="stock-status-pill stock-available">
                                Đang mượn
                              </span>
                            </td>
                            <td>
                              {tre > 0 ? (
                                <span className="stock-status-pill stock-out">
                                  TRỄ {tre} NGÀY!
                                </span>
                              ) : (
                                <span className="stock-status-pill stock-available">
                                  Còn trong hạn
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Danh sach sach dang dat cho */}
              <div className="ws-subblock">
                <h3>Sách đang đặt chờ ({myWaitItems.length})</h3>
                {myWaitItems.length === 0 ? (
                  <div className="ws-empty-box">
                    Bạn chưa đăng ký đặt chờ cuốn sách nào.
                  </div>
                ) : (
                  <div className="ws-table-wrap">
                    <table className="ws-table">
                      <thead>
                        <tr>
                          <th>Mã sách</th>
                          <th>Tên sách</th>
                          <th>Ngày đăng ký chờ</th>
                          <th>Trạng thái</th>
                        </tr>
                      </thead>
                      <tbody>
                        {myWaitItems.map((q, idx) => {
                          const b = findBook(q.maSach);
                          return (
                            <tr key={idx}>
                              <td className="mono-cell">{q.maSach}</td>
                              <td>{b ? getDisplayTitle(b) : q.maSach}</td>
                              <td>{q.ngayDangKy}</td>
                              <td>
                                <span className="stock-status-pill stock-out">
                                  Đang chờ cấp sách tự động
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Phieu muon da tra */}
              {returnedBorrows.length > 0 && (
                <div className="ws-subblock">
                  <h3>Phiếu mượn đã hoàn tất ({returnedBorrows.length})</h3>
                  <div className="ws-table-wrap">
                    <table className="ws-table">
                      <thead>
                        <tr>
                          <th>Mã phiếu</th>
                          <th>Sách</th>
                          <th>Ngày mượn</th>
                          <th>Hạn trả</th>
                          <th>Ngày trả thực tế</th>
                          <th>Phí quá hạn</th>
                        </tr>
                      </thead>
                      <tbody>
                        {returnedBorrows.map((t) => {
                          const b = findBook(t.maSach);
                          return (
                            <tr key={t.maGD}>
                              <td className="mono-cell">{t.maGD}</td>
                              <td>
                                {b ? getDisplayTitle(b) : t.maSach} ({t.maSach})
                              </td>
                              <td>{t.ngayMuon}</td>
                              <td>{t.hanTra}</td>
                              <td>{t.ngayTraThucTe}</td>
                              <td>
                                {t.tienPhat > 0
                                  ? `${t.tienPhat.toLocaleString('vi-VN')}đ`
                                  : '0đ'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: LICH SU & PHI QUA HAN */}
          {activeTab === 'history' && (
            <div className="ws-section-stack">
              <div className="ws-form-card">
                <h3>Chi tiết tiền phạt quá hạn tích lũy</h3>
                <p className="ws-form-desc">
                  Độc giả: <strong>{currentUser.hoTen} ({currentUser.maND})</strong> · Tổng tiền phạt nợ hiện tại:{' '}
                  <strong style={{ color: currentUser.tongTienPhat > 0 ? 'var(--status-danger)' : 'var(--status-ok)' }}>
                    {currentUser.tongTienPhat.toLocaleString('vi-VN')}đ
                  </strong>
                </p>
                {currentUser.tongTienPhat > 0 ? (
                  <div className="active-borrow-notice queued">
                    <div>
                      <strong>[CHÚ Ý] Bạn đang có khoản tiền phạt quá hạn chưa thanh toán!</strong>
                      <span>
                        Vui lòng mang tiền đến quầy Thủ thư để thanh toán sớm nhất có thể để tiếp tục được mượn sách.
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="active-borrow-notice">
                    <div>
                      <strong>[OK] Bạn không có bất kỳ khoản nợ tiền phạt nào.</strong>
                      <span>Xin cảm ơn bạn đã tuân thủ đúng hạn trả sách của thư viện!</span>
                    </div>
                  </div>
                )}
              </div>

              <h3>Nhật ký mượn trả cá nhân ({myHistory.length})</h3>
              {myHistory.length === 0 ? (
                <div className="ws-empty-box">
                  Chưa có lịch sử giao dịch nào được ghi nhận.
                </div>
              ) : (
                <div className="ws-table-wrap">
                  <table className="ws-table">
                    <thead>
                      <tr>
                        <th>Mã nhật ký</th>
                        <th>Hoạt động</th>
                        <th>Sách liên quan</th>
                        <th>Ngày thực hiện</th>
                      </tr>
                    </thead>
                    <tbody>
                      {myHistory.map((h) => {
                        const b = findBook(h.maSach);
                        return (
                          <tr key={h.maLog}>
                            <td className="mono-cell">{h.maLog}</td>
                            <td>
                              <span
                                className={`stock-status-pill ${
                                  h.loaiGiaoDich === 'TRA_SACH_TRE'
                                    ? 'stock-out'
                                    : 'stock-available'
                                }`}
                              >
                                {formatHistoryAction(h.loaiGiaoDich)}
                              </span>
                            </td>
                            <td>
                              {b ? getDisplayTitle(b) : h.maSach} ({h.maSach})
                            </td>
                            <td>{h.ngayThucHien}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: HO SO & DOI MAT KHAU */}
          {activeTab === 'profile' && (
            <div className="ws-two-col-forms">
              <form className="ws-form-card" onSubmit={handleSaveProfile}>
                <h3>Thông tin Hồ sơ cá nhân</h3>
                <p className="ws-form-desc">
                  Cập nhật họ tên và số điện thoại liên hệ (10 chữ số bắt đầu bằng số 0).
                </p>

                <label className="form-field">
                  <span>Mã độc giả</span>
                  <input type="text" value={currentUser.maND} disabled />
                </label>

                <label className="form-field">
                  <span>Họ và tên</span>
                  <input
                    type="text"
                    value={hoTen}
                    onChange={(e) => setHoTen(e.target.value)}
                    required
                  />
                </label>

                <label className="form-field">
                  <span>Số điện thoại</span>
                  <input
                    type="text"
                    value={soDienThoai}
                    onChange={(e) => setSoDienThoai(e.target.value)}
                    placeholder="VD: 0914333444"
                    required
                  />
                </label>

                <button
                  type="submit"
                  className="primary-gold-btn"
                  disabled={busyId === 'profile'}
                >
                  {busyId === 'profile' ? 'Đang lưu...' : 'Lưu thông tin hồ sơ'}
                </button>
              </form>

              <form className="ws-form-card" onSubmit={handleChangePassword}>
                <h3>Đổi mật khẩu tài khoản</h3>
                <p className="ws-form-desc">
                  Nhập mật khẩu hiện tại và mật khẩu mới để bảo mật tài khoản.
                </p>

                <label className="form-field">
                  <span>Mật khẩu hiện tại</span>
                  <input
                    type="password"
                    value={oldPass}
                    onChange={(e) => setOldPass(e.target.value)}
                    required
                  />
                </label>

                <label className="form-field">
                  <span>Mật khẩu mới</span>
                  <input
                    type="password"
                    value={newPass}
                    onChange={(e) => setNewPass(e.target.value)}
                    required
                  />
                </label>

                <label className="form-field">
                  <span>Xác nhận mật khẩu mới</span>
                  <input
                    type="password"
                    value={confirmPass}
                    onChange={(e) => setConfirmPass(e.target.value)}
                    required
                  />
                </label>

                <button
                  type="submit"
                  className="primary-gold-btn"
                  disabled={busyId === 'password'}
                >
                  {busyId === 'password' ? 'Đang cập nhật...' : 'Cập nhật mật khẩu'}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
