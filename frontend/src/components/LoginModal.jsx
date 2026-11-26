import React, { useState } from 'react';

const QUICK_ACCOUNTS = [
  {
    maND: 'RD001',
    matKhau: 'pass123',
    label: 'RD001 · Trần Ngọc Hiếu',
    role: 'Độc giả',
  },
  {
    maND: 'RD002',
    matKhau: 'pass123',
    label: 'RD002 · Lê Thị Mai',
    role: 'Độc giả (Có phí phạt 15.000đ)',
  },
  {
    maND: 'AD001',
    matKhau: 'admin123',
    label: 'AD001 · Nguyễn Thành Hưng',
    role: 'Thủ thư (Ca Sáng)',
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
    <div className="modal-backdrop login-backdrop" onClick={onClose}>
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
          Đóng ×
        </button>

        <div className="login-header">
          <span className="login-eyebrow">AURELIA LIBRARY</span>
          <h2>Đăng Nhập Tài Khoản</h2>
          <p>Dành cho Độc giả và Thủ thư thư viện</p>
        </div>

        {/* Chon nhanh tai khoan mau */}
        <div className="quick-accounts">
          <span className="quick-label">Chọn nhanh tài khoản dùng thử:</span>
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
            <span>Mã tài khoản</span>
            <input
              type="text"
              value={maND}
              onChange={(e) => setMaND(e.target.value)}
              placeholder="VD: RD001 hoặc AD001"
              required
            />
          </label>

          <label className="form-field">
            <span>Mật khẩu</span>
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
            {loading ? 'Đang đăng nhập...' : 'Đăng nhập'}
          </button>
        </form>
      </div>
    </div>
  );
}
