import React, { useEffect, useRef, useState } from 'react';
import {
  getBookArt,
  getDisplayGenre,
  getDisplayTitle,
} from '../utils/bookArtGenerator.js';

// Ham toan hoc goc tu leon-vasari-vhs.html
function smoothstep(x) {
  const c = Math.max(0, Math.min(1, x));
  return c * c * (3 - 2 * c);
}

function B(r) {
  if (Math.abs(r) < 1) {
    return (r + Math.sin(Math.PI * r) / Math.PI) / 2;
  }
  return r > 0 ? 0.5 : -0.5;
}

export default function HeroBookshelf3D({ topBooks = [], onSelectBook }) {
  const sectionRef = useRef(null);
  const shelfRef = useRef(null);
  const stageRef = useRef(null);
  const playRingRef = useRef(null);

  const capTitleRef = useRef(null);
  const capSubRef = useRef(null);
  const capMetaRef = useRef(null);

  const [activeIndex, setActiveIndex] = useState(0);

  // Luu trang thai vat ly 3D trong ref de chay requestAnimationFrame 60fps muot ma
  const physRef = useRef({
    s: 14,
    T: 14,
    hover: -1,
    active: 0,
    mx: 0,
    my: 0,
    tiltX: 0,
    tiltY: 0,
    isDragging: false,
    dragPreventClick: false,
    pointerDown: false,
    dragStartX: 0,
    dragStartT: 0,
    W: 1440,
    SH: 420,
    H: 340,
    ws: 57,
    d: 179,
    gap: 10,
    tapes: [],
  });

  // Ham chuyen dong chu co mask (swapMaskedLine) giu nguyen tu leon-vasari-vhs.html
  const swapMaskedLine = (maskEl, newText, dir) => {
    if (!maskEl) return;
    const oldSpans = Array.from(maskEl.querySelectorAll('span'));
    const newSpan = document.createElement('span');
    newSpan.textContent = newText;
    maskEl.appendChild(newSpan);

    newSpan.animate(
      [
        { transform: `translateY(${dir * 105}%)` },
        { transform: 'translateY(0%)' },
      ],
      {
        duration: 600,
        easing: 'cubic-bezier(.2, .8, .2, 1)',
        fill: 'both',
      }
    );

    oldSpans.forEach((oldSpan) => {
      if (oldSpan.dataset.leaving === '1') return;
      oldSpan.dataset.leaving = '1';
      const anim = oldSpan.animate(
        [
          { transform: 'translateY(0%)' },
          { transform: `translateY(${-dir * 105}%)` },
        ],
        {
          duration: 600,
          easing: 'cubic-bezier(.2, .8, .2, 1)',
          fill: 'both',
        }
      );
      anim.onfinish = () => {
        if (oldSpan.parentNode === maskEl) {
          maskEl.removeChild(oldSpan);
        }
      };
    });
  };

  useEffect(() => {
    const N = topBooks.length;
    if (N === 0) return;

    const sectionEl = sectionRef.current;
    const stageEl = stageRef.current;
    const shelfEl = shelfRef.current;
    const playRingEl = playRingRef.current;
    if (!sectionEl || !stageEl || !shelfEl) return;

    const totalVirtual = N * 3;
    const startIdx = Math.min(4, Math.floor(N / 2));
    const st = physRef.current;
    st.s = N + startIdx;
    st.T = N + startIdx;
    st.active = startIdx;
    setActiveIndex(startIdx);

    // Xay dung 3 * N cuon sach ao tren ke 3D (.tape > .face.sp + .face.cv)
    stageEl.innerHTML = '';
    const tapes = [];

    for (let copy = 0; copy < 3; copy++) {
      for (let i = 0; i < N; i++) {
        const v = copy * N + i;
        const book = topBooks[i];
        const art = getBookArt(book);

        const tapeEl = document.createElement('div');
        tapeEl.className = 'lv-tape';
        tapeEl.dataset.v = String(v);

        const spEl = document.createElement('div');
        spEl.className = 'lv-face lv-sp';
        spEl.style.backgroundImage = `url("${art.spineUrl}")`;
        spEl.style.backgroundSize = '100% 100%';

        const cvEl = document.createElement('div');
        cvEl.className = 'lv-face lv-cv';
        cvEl.style.backgroundImage = `url("${art.coverUrl}")`;
        cvEl.style.backgroundSize = '100% 100%';

        tapeEl.appendChild(spEl);
        tapeEl.appendChild(cvEl);
        stageEl.appendChild(tapeEl);

        const tapeObj = { v, i, el: tapeEl, spEl, cvEl, lift: 0 };
        tapes.push(tapeObj);

        tapeEl.addEventListener('pointerenter', () => {
          st.hover = v;
        });
        tapeEl.addEventListener('pointerleave', () => {
          if (st.hover === v) st.hover = -1;
        });
        tapeEl.addEventListener('click', () => {
          if (st.dragPreventClick) return;
          const half = totalVirtual / 2;
          const r =
            (((v - st.s + half) % totalVirtual) + totalVirtual) % totalVirtual -
            half;
          if (Math.abs(r) < 0.5) {
            if (onSelectBook) onSelectBook(topBooks[i]);
          } else {
            st.T = Math.round(st.T + r);
          }
        });
      }
    }
    st.tapes = tapes;

    // Khoi tao caption ban dau dong nhat voi khi cuon
    const initBook = topBooks[startIdx];
    if (initBook) {
      if (capTitleRef.current) {
        capTitleRef.current.textContent = '';
        const sp = document.createElement('span');
        sp.textContent = getDisplayTitle(initBook);
        capTitleRef.current.appendChild(sp);
      }
      if (capSubRef.current) {
        capSubRef.current.textContent = '';
        const sp = document.createElement('span');
        sp.textContent = `${initBook.tacGia.toUpperCase()} · ${getDisplayGenre(initBook.theLoai).toUpperCase()}`;
        capSubRef.current.appendChild(sp);
      }
      if (capMetaRef.current) {
        capMetaRef.current.textContent = '';
        const sp = document.createElement('span');
        sp.textContent = `#${startIdx + 1} TOP MƯỢN · ${initBook.maSach} · KỆ ${initBook.viTri} · ${initBook.soLuotMuon} LƯỢT MƯỢN`;
        capMetaRef.current.appendChild(sp);
      }
    }

    // Do kich thuoc ke 3D theo dung ty le 10 quyen trai + 1 bia giua + 10 quyen phai
    // Tong chieu ngang cua 10 trai + 1 giua + 10 phai xap xi 4.55 * H
    const measure = () => {
      const rect = shelfEl.getBoundingClientRect();
      st.W = rect.width || window.innerWidth;
      const computedH = Math.max(280, Math.min(420, st.W / 4.55));
      st.H = computedH;
      st.ws = (st.H * 142) / 840;
      st.d = (st.H * 474) / 900;
      st.gap = st.H * 0.03;

      sectionEl.style.setProperty('--H', `${st.H}px`);
      stageEl.style.setProperty('--H', `${st.H}px`);
      stageEl.style.setProperty('--ws', `${st.ws}px`);
      stageEl.style.setProperty('--d', `${st.d}px`);

      if (playRingEl) {
        playRingEl.style.left = `calc(50% - ${0.5 * st.d + 6}px)`;
        playRingEl.style.top = `calc(50% + ${0.34 * st.H}px)`;
      }
    };

    measure();
    window.addEventListener('resize', measure);

    // Ho tro cuon ngang 2 ngon tren Touchpad laptop (wheel deltaX) + Shift+Scroll
    let wheelSnapTimer = null;
    const handleWheel = (e) => {
      const isHorizontal =
        Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.shiftKey;
      if (!isHorizontal) return;

      e.preventDefault();
      const delta = Math.abs(e.deltaX) > 0 ? e.deltaX : e.deltaY;
      st.T += (delta / Math.max(24, st.ws + st.gap)) * 0.65;

      clearTimeout(wheelSnapTimer);
      wheelSnapTimer = setTimeout(() => {
        st.T = Math.round(st.T);
      }, 150);
    };
    shelfEl.addEventListener('wheel', handleWheel, { passive: false });

    // Ho tro phim mui ten trai / phai khi khong dang go trong o input hoac mo modal
    const handleKeyDown = (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (document.querySelector('.modal-backdrop')) return;
      if (e.key === 'ArrowLeft') {
        st.T = Math.round(st.T) - 1;
      } else if (e.key === 'ArrowRight') {
        st.T = Math.round(st.T) + 1;
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    // Dam bao tha chuot o bat ky dau tren cua so deu ket thuc thao tac keo (khong bi ket drag)
    const handleWindowPointerUp = () => {
      if (!st.pointerDown) return;
      st.pointerDown = false;
      if (st.isDragging) {
        st.isDragging = false;
        st.T = Math.round(st.T);
        setTimeout(() => {
          st.dragPreventClick = false;
        }, 60);
      }
    };
    window.addEventListener('pointerup', handleWindowPointerUp);
    window.addEventListener('pointercancel', handleWindowPointerUp);

    // Vong lap vat ly requestAnimationFrame
    let rafId = null;
    let lastTime = performance.now();

    const wrapRelative = (diff) => {
      const half = totalVirtual / 2;
      return (((diff + half) % totalVirtual) + totalVirtual) % totalVirtual - half;
    };

    const F = (r) => {
      return r * (st.ws + st.gap) + (st.d - st.ws + 1.6 * st.gap) * B(r);
    };

    const tick = (now) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      // 1. Lo xo cuon
      const k = st.isDragging ? 18 : 5.4;
      st.s += (st.T - st.s) * (1 - Math.exp(-k * dt));
      if (Math.abs(st.T - st.s) < 1e-4) st.s = st.T;

      // 2. Chuan hoa vong lap vo tan
      if (Math.abs(st.s - totalVirtual / 2) > N * 4) {
        const loops = Math.trunc((st.s - totalVirtual / 2) / N);
        st.s -= loops * N;
        st.T -= loops * N;
      }

      // 3. Kiem tra sach active o trung tam
      const curActive = ((Math.round(st.s) % N) + N) % N;
      if (curActive !== st.active) {
        const dir = Math.sign(st.T - st.s) || 1;
        st.active = curActive;
        setActiveIndex(curActive);
        const b = topBooks[curActive];
        if (b) {
          const stepDir = dir >= 0 ? 1 : -1;
          swapMaskedLine(capTitleRef.current, getDisplayTitle(b), stepDir);
          swapMaskedLine(
            capSubRef.current,
            `${b.tacGia.toUpperCase()} · ${getDisplayGenre(b.theLoai).toUpperCase()}`,
            stepDir
          );
          swapMaskedLine(
            capMetaRef.current,
            `#${curActive + 1} TOP MƯỢN · ${b.maSach} · KỆ ${b.viTri} · ${b.soLuotMuon} LƯỢT MƯỢN`,
            stepDir
          );
        }
      }

      // 4. Do nghieng 3D theo vi tri con tro
      const rect = shelfEl.getBoundingClientRect();
      const localX = st.mx - (rect.left + rect.width / 2);
      const localY = st.my - (rect.top + rect.height / 2);
      const settled = Math.abs(st.T - st.s) < 0.3;
      const onCover =
        settled &&
        Math.abs(localX) <= 0.55 * st.d &&
        Math.abs(localY) <= 0.55 * st.H;

      let targetTiltY = 0;
      let targetTiltX = 0;
      if (onCover) {
        targetTiltY = (localX / (0.55 * st.d)) * 9;
        targetTiltX = -(localY / (st.H / 2)) * 6;
      } else {
        targetTiltY = (localX / Math.max(1, st.W)) * 5;
        targetTiltX = 0;
      }
      const tiltAlpha = 1 - Math.exp(-7 * dt);
      st.tiltY += (targetTiltY - st.tiltY) * tiltAlpha;
      st.tiltX += (targetTiltX - st.tiltX) * tiltAlpha;

      // 5. Cap nhat ma tran 3D cho tung cuon sach (gioi han hien thi gon trong 10 quyen moi ben)
      const cullLimit = st.W / 2 + st.d;
      const liftAlpha = 1 - Math.exp(-12 * dt);

      for (let idx = 0; idx < st.tapes.length; idx++) {
        const t = st.tapes[idx];
        const r = wrapRelative(t.v - st.s);
        const absR = Math.abs(r);
        const x = F(r);

        if (absR > 10.6 || Math.abs(x) > cullLimit) {
          t.el.style.visibility = 'hidden';
          continue;
        }
        t.el.style.visibility = 'visible';

        const isHoveredInactive = st.hover === t.v && absR > 0.5;
        const liftTarget = isHoveredInactive ? 1 : 0;
        t.lift += (liftTarget - t.lift) * liftAlpha;

        const o = smoothstep(Math.max(0, 1 - absR));
        const rotY = -90 * o + st.tiltY * o;
        const rotX = st.tiltX * o;
        const rotZ = -4.5 * o;
        const tz = o * 0.2 * st.H;
        const ty = -o * 0.025 * st.H - t.lift * 0.045 * st.H;

        t.el.style.transform = `translate3d(${x.toFixed(2)}px, ${ty.toFixed(2)}px, ${tz.toFixed(2)}px) rotateZ(${rotZ.toFixed(3)}deg) rotateX(${rotX.toFixed(3)}deg) rotateY(${rotY.toFixed(3)}deg)`;
        t.el.style.zIndex = String(Math.round(100 - absR * 4));

        t.spEl.style.setProperty('--shade', (o * 0.55).toFixed(3));
        t.cvEl.style.setProperty('--shade', ((1 - o) * 0.5).toFixed(3));
      }

      // 6. Cap nhat Play Ring
      if (playRingEl) {
        const ringScale = smoothstep(Math.max(0, 1 - Math.abs(st.T - st.s) * 3));
        playRingEl.style.transform = `scale(${ringScale.toFixed(3)})`;
        playRingEl.style.pointerEvents = ringScale > 0.1 ? 'auto' : 'none';
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      clearTimeout(wheelSnapTimer);
      window.removeEventListener('resize', measure);
      shelfEl.removeEventListener('wheel', handleWheel);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('pointerup', handleWindowPointerUp);
      window.removeEventListener('pointercancel', handleWindowPointerUp);
    };
  }, [topBooks]);

  // Su kien keo chuot & di chuyen tren Section 2
  const handlePointerDown = (e) => {
    if (e.button !== 0) return;
    const st = physRef.current;
    st.pointerDown = true;
    st.isDragging = false;
    st.dragPreventClick = false;
    st.dragStartX = e.clientX;
    st.dragStartT = st.T;
  };

  const handlePointerMove = (e) => {
    const st = physRef.current;
    st.mx = e.clientX;
    st.my = e.clientY;
    if (!st.pointerDown) return;
    const dx = e.clientX - st.dragStartX;
    if (!st.isDragging && Math.abs(dx) > 5) {
      st.isDragging = true;
      st.dragPreventClick = true;
    }
    if (st.isDragging) {
      st.T = st.dragStartT - dx / Math.max(24, st.ws + st.gap);
    }
  };

  const handlePointerUp = () => {
    const st = physRef.current;
    if (!st.pointerDown) return;
    st.pointerDown = false;
    if (st.isDragging) {
      st.isDragging = false;
      st.T = Math.round(st.T);
      setTimeout(() => {
        st.dragPreventClick = false;
      }, 60);
    }
  };

  const handleStep = (delta) => {
    const st = physRef.current;
    st.T = Math.round(st.T) + delta;
  };

  const handleJumpToIndex = (targetIdx) => {
    const N = topBooks.length;
    if (!N) return;
    const st = physRef.current;
    const curMod = ((Math.round(st.T) % N) + N) % N;
    let diff = targetIdx - curMod;
    if (diff > N / 2) diff -= N;
    if (diff < -N / 2) diff += N;
    st.T = Math.round(st.T) + diff;
  };

  const activeBook = topBooks[activeIndex] || topBooks[0];

  return (
    <section
      ref={sectionRef}
      className="section-hero-3d"
      aria-label="Top 10 Sách được mượn nhiều nhất"
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onPointerLeave={handlePointerUp}
    >
      {/* Hieu ung anh sang thu vien & nen */}
      <div className="hero-ambient-backdrop" />
      <div className="hero-shelf-surface" />

      {/* Khoi tieu de phia tren Section 2 */}
      <div className="hero-header">
        <div className="hero-eyebrow">
          <span className="eyebrow-line" />
          <span>TOP 10 MOST BORROWED BOOKS · BẢNG XẾP HẠNG LƯỢT MƯỢN</span>
          <span className="eyebrow-line" />
        </div>
        <h1 className="hero-title">Khám Phá Những Tác Phẩm Nổi Bật Nhất</h1>
      </div>

      {/* San khau 3D Bookshelf (Chuan 10 quyen trai + 1 bia giua + 10 quyen phai) */}
      <div
        ref={shelfRef}
        className="lv-shelf"
        onPointerDown={handlePointerDown}
      >
        <div ref={stageRef} className="lv-stage" />

        {/* Nut Play Ring mo chi tiet sach */}
        <button
          ref={playRingRef}
          type="button"
          className="lv-play-ring"
          title="Xem chi tiết & Mượn sách"
          onClick={() => activeBook && onSelectBook && onSelectBook(activeBook)}
        >
          <svg viewBox="0 0 12 12" aria-hidden="true">
            <polygon points="2,1 11,6 2,11" />
          </svg>
        </button>
      </div>

      {/* Nut dieu huong < va > hai ben */}
      <button
        type="button"
        className="hero-nav-arrow prev"
        aria-label="Sách trước"
        onClick={() => handleStep(-1)}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      <button
        type="button"
        className="hero-nav-arrow next"
        aria-label="Sách tiếp theo"
        onClick={() => handleStep(1)}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M9 18l6-6-6-6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {/* Caption truot co mask & Thanh cham chi bao (Pagination Dots) */}
      <div className="hero-bottom-bar">
        <div
          className="lv-captions"
          onClick={() => activeBook && onSelectBook && onSelectBook(activeBook)}
          title="Nhấn để mở chi tiết sách"
        >
          <div ref={capTitleRef} className="lv-cap-mask lv-cap-title">
            <span>{activeBook ? getDisplayTitle(activeBook) : ''}</span>
          </div>
          <div ref={capSubRef} className="lv-cap-mask lv-cap-sub">
            <span>
              {activeBook
                ? `${activeBook.tacGia.toUpperCase()} · ${getDisplayGenre(activeBook.theLoai).toUpperCase()}`
                : ''}
            </span>
          </div>
          <div ref={capMetaRef} className="lv-cap-mask lv-cap-year">
            <span>
              {activeBook
                ? `${activeBook.maSach} · KỆ ${activeBook.viTri} · ${activeBook.soLuotMuon} LƯỢT MƯỢN`
                : ''}
            </span>
          </div>
        </div>

        <div className="hero-dots" role="tablist" aria-label="Chọn sách trong Top 10">
          {topBooks.map((b, idx) => (
            <button
              key={b.maSach}
              type="button"
              role="tab"
              aria-selected={idx === activeIndex}
              className={`hero-dot ${idx === activeIndex ? 'active' : ''}`}
              title={`#${idx + 1}: ${getDisplayTitle(b)} (${b.soLuotMuon} lượt mượn)`}
              onClick={() => handleJumpToIndex(idx)}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
