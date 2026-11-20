import React, { useState } from 'react';

export default function FooterSection({ config, onQuickLookup }) {
  const [lookupCode, setLookupCode] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!lookupCode.trim()) return;
    onQuickLookup(lookupCode.trim().toUpperCase());
  };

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
            <span className="brand-sub">LIBRARY · PBL 2</span>
          </div>
        </div>

        {/* Cum 2 (Giua - Trai): Quy dinh Muon / Tra tu ConfigManager (data/config.ini) */}
        <div className="footer-policy">
          <div className="policy-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
              <rect x="3" y="5" width="18" height="14" rx="2" />
              <path d="m3 7 9 6 9-6" />
            </svg>
          </div>
          <div className="policy-text">
            <strong>Quy định Mượn/Trả & Tra cứu nhanh</strong>
            <span>
              Hạn mượn tối đa <b>{config?.maxBorrowDays || 14} ngày</b> · Phạt trễ hạn{' '}
              <b>{(config?.finePerDay || 5000).toLocaleString('vi-VN')}đ/ngày</b> · HashTable{' '}
              <b>M={config?.hashTableSize || 101}</b>
            </span>
          </div>
        </div>

        {/* Cum 3 (Giua - Phai): O tra cuu nhanh Ma sach (BKxxx) / Ma giao dich (GDxxx) */}
        <form className="footer-lookup-form" onSubmit={handleSubmit}>
          <input
            type="text"
            className="footer-lookup-input"
            placeholder="Nhập mã sách (BK001) hoặc mã phiếu (GD002)..."
            value={lookupCode}
            onChange={(e) => setLookupCode(e.target.value)}
          />
          <button type="submit" className="footer-lookup-btn">
            Tra cứu
          </button>
        </form>

        {/* Cum 4 (Phai): Thong tin Do an PBL 2 & CTDL */}
        <div className="footer-meta">
          <span className="footer-meta-label">C++17 Core</span>
          <div className="footer-tech-badges">
            <span className="tech-circle" title="DoublyLinkedList + In-place MergeSort">
              DLL
            </span>
            <span className="tech-circle" title="HashTable Separate Chaining O(1)">
              HT
            </span>
            <span className="tech-circle" title="FIFO Waitlist Queue">
              Q
            </span>
            <span className="tech-circle" title="LIFO Undo & History Stack">
              ST
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
