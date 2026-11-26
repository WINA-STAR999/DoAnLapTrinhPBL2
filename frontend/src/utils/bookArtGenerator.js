// Tien ich xu ly duong dan anh bia (anhBia) va anh gay (anhGay) truc tiep tu doi tuong Sach

const DEFAULT_COVER = '/data/images/covers/default_cover.png';
const DEFAULT_SPINE = '/data/images/spines/default_spine.png';

const VIETNAMESE_DISPLAY_TITLES = {
  BK001: { raw: 'Cau Truc Du Lieu va Giai Thuat', title: 'Cấu Trúc Dữ Liệu & Giải Thuật', sub: 'DATA STRUCTURES & ALGORITHMS' },
  BK002: { raw: 'Lap Trinh Huong Doi Tuong C++', title: 'Lập Trình Hướng Đối Tượng C++', sub: 'OBJECT-ORIENTED PROGRAMMING' },
  BK003: { raw: 'Design Patterns Elements of Reusable OO Software', title: 'Design Patterns: OO Software', sub: 'GANG OF FOUR CLASSIC EDITION' },
  BK004: { raw: 'Clean Architecture', title: 'Clean Architecture', sub: 'KIẾN TRÚC PHẦN MỀM BỀN VỮNG' },
  BK005: { raw: 'Giai Thuat va Lap Trinh', title: 'Giải Thuật & Lập Trình', sub: 'ALGORITHMIC PROBLEM SOLVING' },
  BK006: { raw: 'Clean Code Nghe Thuat Viet Ma Sach', title: 'Clean Code: Mã Nguồn Sạch', sub: 'A HANDBOOK OF AGILE CRAFTSMANSHIP' },
  BK007: { raw: 'Nhap Mon Tri Tue Nhan Tao va Hoc May', title: 'Trí Tuệ Nhân Tạo & Học Máy', sub: 'ARTIFICIAL INTELLIGENCE' },
  BK008: { raw: 'He Dieu Hanh Khai Niem va Thiet Ke', title: 'Hệ Điều Hành: Khái Niệm & Thiết Kế', sub: 'OPERATING SYSTEM CONCEPTS' },
  BK009: { raw: 'Mang May Tinh Tu Tren Xuong', title: 'Mạng Máy Tính Từ Trên Xuống', sub: 'COMPUTER NETWORKING TOP-DOWN' },
  BK010: { raw: 'Refactoring Cai Tien Thiet Ke Ma Nguon', title: 'Refactoring: Cải Tiến Mã Nguồn', sub: 'IMPROVING EXISTING CODE DESIGN' },
  BK011: { raw: 'Co So Du Lieu va He Quan Tri SQL', title: 'Cơ Sở Dữ Liệu & Hệ Quản Trị SQL', sub: 'FUNDAMENTALS OF DATABASE SYSTEMS' },
  BK012: { raw: 'The Pragmatic Programmer Lap Trinh Thuc Dung', title: 'The Pragmatic Programmer', sub: 'LẬP TRÌNH VIÊN THỰC DỤNG' },
};

const GENRE_LABELS = {
  'Giao Trinh': 'Giáo trình Đại học',
  'Cong Nghe Phan Mem': 'Công nghệ Phần mềm',
  'Tham Khao': 'Tài liệu Tham khảo',
  'Tri Tue Nhan Tao': 'Trí tuệ Nhân tạo',
  'He Thong Mang': 'Hệ thống & Mạng',
};

export function getDisplayTitle(book) {
  if (!book) return '';
  const mapped = VIETNAMESE_DISPLAY_TITLES[book.maSach];
  if (mapped && book.tenSach === mapped.raw) {
    return mapped.title;
  }
  return book.tenSach;
}

export function getDisplaySubtitle(book) {
  if (!book) return '';
  const mapped = VIETNAMESE_DISPLAY_TITLES[book.maSach];
  return mapped ? mapped.sub : (book.theLoai || 'AURELIA COLLECTION').toUpperCase();
}

export function getDisplayGenre(theLoai) {
  return GENRE_LABELS[theLoai] || theLoai || 'Chuyên khảo';
}

// Chuyen duong dan luu trong thuoc tinh anhBia / anhGay thanh URL hop le de trinh duyet tai truc tiep
export function resolveBookImageUrl(rawPath, fallbackUrl) {
  const cleaned = String(rawPath || '').trim().replace(/\\/g, '/');
  if (!cleaned) return fallbackUrl;
  if (cleaned.startsWith('http://') || cleaned.startsWith('https://') || cleaned.startsWith('data:image/')) {
    return cleaned;
  }
  if (cleaned.startsWith('/')) {
    return cleaned;
  }
  return `/${cleaned}`;
}

// Lay truc tiep anhBia va anhGay tu thuoc tinh cua doi tuong Sach (khong dung anh tu sinh)
export function getBookArt(book) {
  if (!book) {
    return { coverUrl: DEFAULT_COVER, spineUrl: DEFAULT_SPINE };
  }
  return {
    coverUrl: resolveBookImageUrl(book.anhBia, DEFAULT_COVER),
    spineUrl: resolveBookImageUrl(book.anhGay, DEFAULT_SPINE),
  };
}
