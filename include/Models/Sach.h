#ifndef SACH_H
#define SACH_H

#include <string>

using namespace std;

// Lop Sach dai dien cho thuc the sach trong kho thu vien
class Sach {
public:
    // Duong dan mac dinh khi nguoi dung khong cung cap anh bia / anh gay
    static const string DEFAULT_ANH_BIA;
    static const string DEFAULT_ANH_GAY;

    Sach(const string& ma = "", const string& ten = "", const string& tg = "", const string& tl = "",
         int nam = 0, int tongSL = 0, int slHienCo = 0, const string& vt = "",
         const string& bia = "", const string& gay = "", int luotMuon = 0);

    // Xuat chuoi dinh dang luu books.txt voi 11 truong ngan cach boi '|'
    string serializeToFile() const;

    string getMaSach() const;
    string getTenSach() const;
    string getTacGia() const;
    string getTheLoai() const;
    int getNamXB() const;
    int getTongSoLuong() const;
    int getSoLuongHienCo() const;
    string getViTri() const;
    string getAnhBia() const;
    string getAnhGay() const;
    int getSoLuotMuon() const;

    bool giamSoLuongHienCo();
    void tangSoLuongHienCo();
    void tangSoLuotMuon();

private:
    string maSach;          // BKxxx
    string tenSach;
    string tacGia;
    string theLoai;
    int namXB;
    int tongSoLuong;
    int soLuongHienCo;
    string viTri;           // Dinh dang A1-T2 -> Ke A1 - Tang 2
    string anhBia;
    string anhGay;
    int soLuotMuon;         // Dung de thong ke Top 10
};

#endif // SACH_H
