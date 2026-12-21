#ifndef THU_THU_H
#define THU_THU_H

#include "NguoiDung.h"
#include <string>

using namespace std;

// Lop ThuThu dai dien cho quan tri vien thu vien (vai tro ADMIN), ke thua tu NguoiDung
class ThuThu : public NguoiDung {
public:
    ThuThu(const string& ma = "", const string& ten = "", const string& sdt = "", const string& mk = "", const string& ca = "Ca Sang");

    string layVaiTro() const override;

    // Dinh dang luu readers.txt: maND|hoTen|soDienThoai|matKhau|ADMIN|caTruc
    string serializeToFile() const override;

    string getCaTruc() const;
    void setCaTruc(const string& ca);

private:
    string caTruc; // Vi du: Ca Sang, Ca Chieu, Ca Toi
};

#endif // THU_THU_H
