import React from 'react';

export default function FooterSection({ config, onScrollTop }) {
  return (
    <footer className="section-footer" role="contentinfo">
      <div className="container-main footer-inner">
        {/* Cum 1 (Trai): Logo & Ten Thu vien AURELIA LIBRARY */}
        <div className="brand-cluster footer-brand">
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
        </div>

        {/* Cum 2 (Giua): Quy dinh Muon/Tra + Gio phuc vu */}
        <div className="footer-policy">
          <div className="policy-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7v5l3 2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <div className="policy-text">
            <strong>Quy định Mượn/Trả &amp; Giờ phục vụ Thư viện</strong>
            <span>
              Thời hạn mượn tối đa <b>{config?.maxBorrowDays || 14} ngày</b> · Phí quá hạn{' '}
              <b>{(config?.finePerDay || 5000).toLocaleString('vi-VN')}đ/ngày</b> · Ca Sáng{' '}
              <b>07:30–11:30</b> · Ca Chiều <b>13:30–17:30</b>
            </span>
          </div>
        </div>

        {/* Cum 3 (Phai): Thong tin ban quyen & Nut len dau trang */}
        <div className="footer-meta">
          <span className="footer-copyright">
            © 2026 Aurelia Library · Hệ thống Quản lý Thư viện
          </span>
          <button
            type="button"
            className="footer-top-btn"
            onClick={onScrollTop}
          >
            Lên đầu trang ↑
          </button>
        </div>
      </div>
    </footer>
  );
}
