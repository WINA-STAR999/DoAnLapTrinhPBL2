#include "../../include/Models/Sach.h"

using namespace std;

// Khoi tao hang so duong dan anh mac dinh (anh rong)
const string Sach::DEFAULT_ANH_BIA = "data/images/covers/default_cover.png";
const string Sach::DEFAULT_ANH_GAY = "data/images/spines/default_spine.png";

// Ham phu kiem tra chuoi rong hoac chi chua khoang trang
static bool laChuoiRong(const string& s) {
    for (int i = 0; i < (int)s.length(); i++) {
        if (s[i] != ' ' && s[i] != '\t' && s[i] != '\r' && s[i] != '\n') {
            return false;
        }
    }
    return true;
}

// Khoi tao day du thong tin mot cuon sach (11 thuoc tinh)
Sach::Sach(const string& ma, const string& ten, const string& tg, const string& tl, 
           int nam, int tongSL, int slHienCo, const string& vt,
           const string& bia, const string& gay, int luotMuon)
    : maSach(ma), tenSach(ten), tacGia(tg), theLoai(tl),
      namXB(nam), tongSoLuong(tongSL), soLuongHienCo(slHienCo), viTri(vt), soLuotMuon(luotMuon) {
    // Neu anh bia hoac anh gay de trong thi tu dong tro toi anh mac dinh
    if (laChuoiRong(bia)) {
        anhBia = DEFAULT_ANH_BIA;
    } else {
        anhBia = bia;
    }

    if (laChuoiRong(gay)) {
        anhGay = DEFAULT_ANH_GAY;
    } else {
        anhGay = gay;
    }
}

// Xuat chuoi 11 truong ngan cach boi '|' de luu xuong file data/books.txt
string Sach::serializeToFile() const {
    return maSach + "|" + tenSach + "|" + tacGia + "|" + theLoai + "|" + 
           to_string(namXB) + "|" + to_string(tongSoLuong) + "|" + 
           to_string(soLuongHienCo) + "|" + viTri + "|" + anhBia + "|" + anhGay + "|" +
           to_string(soLuotMuon);
}

// Cac ham getter
string Sach::getMaSach() const {
    return maSach;
}

string Sach::getTenSach() const {
    return tenSach;
}

string Sach::getTacGia() const {
    return tacGia;
}

string Sach::getTheLoai() const {
    return theLoai;
}

int Sach::getNamXB() const {
    return namXB;
}

int Sach::getTongSoLuong() const {
    return tongSoLuong;
}

int Sach::getSoLuongHienCo() const {
    return soLuongHienCo;
}

string Sach::getViTri() const {
    return viTri;
}

string Sach::getAnhBia() const {
    return anhBia;
}

string Sach::getAnhGay() const {
    return anhGay;
}

int Sach::getSoLuotMuon() const {
    return soLuotMuon;
}

// Giam so luong sach tren gia khi co doc gia muon
bool Sach::giamSoLuongHienCo() {
    if (soLuongHienCo > 0) {
        soLuongHienCo--;
        return true;
    }
    return false;
}

// Tang so luong sach tren gia khi doc gia tra sach
void Sach::tangSoLuongHienCo() {
    if (soLuongHienCo < tongSoLuong) {
        soLuongHienCo++;
    }
}

// Tang tong so luot muon len 1 moi khi co giao dich muon sach thanh cong
void Sach::tangSoLuotMuon() {
    soLuotMuon++;
}
