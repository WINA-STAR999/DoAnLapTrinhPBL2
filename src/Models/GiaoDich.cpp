#include "../../include/Models/GiaoDich.h"

using namespace std;

// === GiaoDich ===
GiaoDich::GiaoDich(const string& mgd, const string& mdg, const string& ms,
                   const string& nm, const string& ht, const string& nttt,
                   const string& tt)
    : maGD(mgd), maDocGia(mdg), maSach(ms),
      ngayMuon(nm), hanTra(ht), ngayTraThucTe(nttt),
      trangThai(tt) {}

string GiaoDich::serializeToFile() const {
    return maGD + "|" + maDocGia + "|" + maSach + "|" +
           ngayMuon + "|" + hanTra + "|" + ngayTraThucTe + "|" +
           trangThai;
}

string GiaoDich::getMaGD() const {
    return maGD;
}

string GiaoDich::getMaDocGia() const {
    return maDocGia;
}

string GiaoDich::getMaSach() const {
    return maSach;
}

string GiaoDich::getNgayMuon() const {
    return ngayMuon;
}

string GiaoDich::getHanTra() const {
    return hanTra;
}

string GiaoDich::getNgayTraThucTe() const {
    return ngayTraThucTe;
}

void GiaoDich::setNgayTraThucTe(const string& nttt) {
    ngayTraThucTe = nttt;
}

string GiaoDich::getTrangThai() const {
    return trangThai;
}

void GiaoDich::setTrangThai(const string& tt) {
    trangThai = tt;
}

// === YeuCauMuon ===
YeuCauMuon::YeuCauMuon(const string& mdg, const string& ms, const string& ndk)
    : maDocGia(mdg), maSach(ms), ngayDangKy(ndk) {}

string YeuCauMuon::serializeToFile() const {
    return maDocGia + "|" + maSach + "|" + ngayDangKy;
}

// === ActionLog ===
ActionLog::ActionLog(ActionType t, const Sach& oldS, const Sach& newS)
    : type(t), oldState(oldS), newState(newS) {}

// === LichSuGiaoDich ===
LichSuGiaoDich::LichSuGiaoDich(const string& ml, const string& lgd, const string& ms,
                               const string& mdg, const string& nth)
    : maLog(ml), loaiGiaoDich(lgd), maSach(ms), maDocGia(mdg), ngayThucHien(nth) {}

string LichSuGiaoDich::serializeToFile() const {
    return maLog + "|" + loaiGiaoDich + "|" + maSach + "|" + maDocGia + "|" + ngayThucHien;
}
