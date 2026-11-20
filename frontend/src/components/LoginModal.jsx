import React, { useState } from 'react';

const QUICK_ACCOUNTS = [
  {
    maND: 'RD001',
    matKhau: 'pass123',
    label: 'RD001 · Trần Ngọc Hiếu',
    role: 'READER (0đ phạt)',
  },
  {
    maND: 'RD002',
    matKhau: 'pass123',
    label: 'RD002 · Lê Thị Mai',
    role: 'READER (15.000đ phạt)',
  },
  {
    maND: 'AD001',
    matKhau: 'admin123',
    label: 'AD001 · Nguyễn Thành Hưng',
    role: 'ADMIN (Ca Sáng)',
  },
];

export default function LoginModal({ isOpen, onClose, onLogin }) {
  const [maND, setMaND] = useState('RD001');
  const [matKhau, setMatKhau] = useState('pass123');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await onLogin(maND.trim().toUpperCase(), matKhau);
      onClose();
    } catch (err) {
      setError(err.message || 'Đăng nhập thất bại!');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card login-modal"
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
          ĐÓNG ×
        </button>

        <div className="login-header">
          <span className="login-eyebrow">SCR-00 · XÁC THỰC HASH TABLE O(1)</span>
          <h2>Đăng Nhập Aurelia Library</h2>
          <p>
            Xác thực qua <code>ReaderService::authenticate</code> &amp; đa hình{' '}
            <code>UserFactory</code>
          </p>
        </div>

        {/* Chon nhanh tai khoan mau trong data/readers.txt */}
        <div className="quick-accounts">
          <span className="quick-label">Chọn nhanh tài khoản mẫu (`data/readers.txt`):</span>
          <div className="quick-pills">
            {QUICK_ACCOUNTS.map((acc) => (
              <button
                key={acc.maND}
                type="button"
                className={`quick-acc-pill ${maND === acc.maND ? 'active' : ''}`}
                onClick={() => {
                  setMaND(acc.maND);
                  setMatKhau(acc.matKhau);
                  setError('');
                }}
              >
                <strong>{acc.label}</strong>
                <small>{acc.role}</small>
              </button>
            ))}
          </div>
        </div>

        <form className="login-form" onSubmit={handleSubmit}>
          <label className="form-field">
            <span>Mã người dùng (`ADxxx` hoặc `RDxxx`)</span>
            <input
              type="text"
              value={maND}
              onChange={(e) => setMaND(e.target.value)}
              placeholder="VD: RD001 hoặc AD001"
              required
            />
          </label>

          <label className="form-field">
            <span>Mật khẩu (`matKhau`)</span>
            <input
              type="password"
              value={matKhau}
              onChange={(e) => setMatKhau(e.target.value)}
              placeholder="Nhập mật khẩu..."
              required
            />
          </label>

          {error && <div className="form-error-msg">{error}</div>}

          <button type="submit" className="primary-gold-btn full-width" disabled={loading}>
            {loading ? 'Đang xác thực với C++ Backend...' : 'Đăng nhập Hệ thống'}
          </button>
        </form>
      </div>
    </div>
  );
}
