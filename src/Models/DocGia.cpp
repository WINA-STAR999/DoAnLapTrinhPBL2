#include "../../include/Models/DocGia.h"

using namespace std;

// Khoi tao doi tuong DocGia
DocGia::DocGia(const string& ma, const string& ten, const string& sdt, const string& mk)
    : NguoiDung(ma, ten, sdt, mk) {}

// Tra ve vai tro doc gia
string DocGia::layVaiTro() const {
    return "READER";
}

// Xuat chuoi luu file: maND|hoTen|soDienThoai|matKhau|READER
string DocGia::serializeToFile() const {
    return maND + "|" + hoTen + "|" + soDienThoai + "|" + matKhau + "|READER";
}
