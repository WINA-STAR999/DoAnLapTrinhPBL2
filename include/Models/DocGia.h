#ifndef DOC_GIA_H
#define DOC_GIA_H

#include "NguoiDung.h"
#include <string>

using namespace std;

// Lop DocGia dai dien cho ban doc muon sach trong thu vien (vai tro READER), ke thua tu NguoiDung
class DocGia : public NguoiDung {
public:
    // Ham tao lop DocGia
    DocGia(const string& ma = "", const string& ten = "", const string& sdt = "", const string& mk = "");

    // Tra ve chuoi dai dien vai tro READER
    string layVaiTro() const override;

    // Dinh dang luu file readers.txt: maND|hoTen|soDienThoai|matKhau|READER
    string serializeToFile() const override;
};

#endif // DOC_GIA_H
