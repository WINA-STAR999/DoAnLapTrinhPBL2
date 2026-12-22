import React, { useState } from 'react';

export default function LoginModal({ isOpen, onClose, onLogin }) {
  const [maND, setMaND] = useState('');
  const [matKhau, setMatKhau] = useState('');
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
