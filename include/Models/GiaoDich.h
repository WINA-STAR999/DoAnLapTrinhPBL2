#ifndef GIAO_DICH_H
#define GIAO_DICH_H

#include "Sach.h"
#include <string>

using namespace std;

// Lop GiaoDich dai dien cho mot luot muon hoac tra sach
class GiaoDich {
public:
    GiaoDich(const string& mgd = "", const string& mdg = "", const string& ms = "",
             const string& nm = "", const string& ht = "", const string& nttt = "CHUA_TRA",
             const string& tt = "DANG_MUON");

    // Dinh dang transactions.txt: maGD|maDocGia|maSach|ngayMuon|hanTra|ngayTraThucTe|trangThai
    string serializeToFile() const;

    string getMaGD() const;
    string getMaDocGia() const;
    string getMaSach() const;
    string getNgayMuon() const;
    string getHanTra() const;

    string getNgayTraThucTe() const;
    void setNgayTraThucTe(const string& nttt);

    string getTrangThai() const;
    void setTrangThai(const string& tt);

private:
    string maGD;            // Vi du: GD001
    string maDocGia;        // RDxxx
    string maSach;          // BKxxx
    string ngayMuon;        // DD/MM/YYYY
    string hanTra;          // DD/MM/YYYY
    string ngayTraThucTe;   // Mac dinh "CHUA_TRA"
    string trangThai;       // "DANG_MUON" hoac "DA_TRA"
};

// Yeu cau trong hang doi cho (Waitlist FIFO Queue)
struct YeuCauMuon {
    string maDocGia;
    string maSach;
    string ngayDangKy;  // DD/MM/YYYY

    YeuCauMuon(const string& mdg = "", const string& ms = "", const string& ndk = "");

    // Dinh dang waitlist_queue.txt: maDocGia|maSach|ngayDangKy
    string serializeToFile() const;
};

// Loai thao tac ho tro Undo Stack cho Sach
enum ActionType {
    ADD_BOOK,
    UPDATE_BOOK,
    DELETE_BOOK
};

struct ActionLog {
    ActionType type;
    Sach oldState;
    Sach newState;

    ActionLog(ActionType t = ADD_BOOK, const Sach& oldS = Sach(), const Sach& newS = Sach());
};

// Ban ghi nhat ky trong ngan xep lich su he thong (History Stack - LIFO)
struct LichSuGiaoDich {
    string maLog;           // Vi du: LG101
    string loaiGiaoDich;    // MUON_SACH, TRA_SACH_*, THEM_SACH, SUA_SACH, XOA_SACH, UNDO_SACH...
    string maSach;
    string maDocGia;
    string ngayThucHien;    // DD/MM/YYYY

    LichSuGiaoDich(const string& ml = "", const string& lgd = "", const string& ms = "",
                   const string& mdg = "", const string& nth = "");

    // Dinh dang history_stack.txt: maLog|loaiGiaoDich|maSach|maDocGia|ngayThucHien
    string serializeToFile() const;
};

#endif // GIAO_DICH_H
