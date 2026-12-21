#ifndef NGUOI_DUNG_H
#define NGUOI_DUNG_H

#include <string>

using namespace std;

// Lop co so truu tuong NguoiDung dai dien cho tat ca nguoi dung trong he thong
class NguoiDung {
public:
    NguoiDung(const string& ma = "", const string& ten = "", const string& sdt = "", const string& mk = "");

    // Ham huy ao de dam bao giai phong dung khi xoa qua con tro NguoiDung*
    virtual ~NguoiDung() = default;

    // Tra ve vai tro: "ADMIN" hoac "READER"
    virtual string layVaiTro() const = 0;

    // Xuat chuoi du lieu ngan cach boi '|' de luu xuong readers.txt
    virtual string serializeToFile() const = 0;

    bool kiemTraMatKhau(const string& mk) const;

    string getMaND() const;

    string getHoTen() const;
    void setHoTen(const string& ten);

    string getSoDienThoai() const;
    void setSoDienThoai(const string& sdt);

    string getMatKhau() const;
    void setMatKhau(const string& mk);

protected:
    string maND;        // Vi du: AD001, RD001
    string hoTen;
    string soDienThoai; // 10 chu so bat dau bang 0
    string matKhau;
};

#endif // NGUOI_DUNG_H
