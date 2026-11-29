// Tien ich xu ly hien thi thong tin va duong dan anh bia (anhBia), anh gay (anhGay)
// dong bo truc tiep 100% voi du lieu goc tu tang BLL / data/books.txt

const DEFAULT_COVER = '/data/images/covers/default_cover.png';
const DEFAULT_SPINE = '/data/images/spines/default_spine.png';

export function getDisplayTitle(book) {
  if (!book) return '';
  return book.tenSach || '';
}

export function getDisplaySubtitle(book) {
  if (!book) return '';
  return (book.theLoai || 'AURELIA COLLECTION').toUpperCase();
}

export function getDisplayGenre(theLoai) {
  return theLoai || 'General';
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
