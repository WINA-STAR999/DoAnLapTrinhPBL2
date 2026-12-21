#ifndef BOOK_SORT_STRATEGIES_H
#define BOOK_SORT_STRATEGIES_H

#include "../Interfaces/ISortStrategy.h"
#include "../Models/Sach.h"
#include <string>

using namespace std;

// Ham phu chuyen chuoi ASCII ve chu thuong de so sanh A-Z khong phan biet hoa thuong
inline string toLowerAsciiForSort(const string& str) {
    string ketQua = "";
    for (int i = 0; i < (int)str.length(); i++) {
        char c = str[i];
        if (c >= 'A' && c <= 'Z') {
            ketQua += (char)(c + 32);
        } else {
            ketQua += c;
        }
    }
    return ketQua;
}

// Chien luoc sap xep sach theo Tua de (A-Z tang dan, khong phan biet hoa thuong)
class SortByTitleStrategy : public ISortStrategy<Sach> {
public:
    bool shouldComeBefore(const Sach& a, const Sach& b) const override {
        string tenA = toLowerAsciiForSort(a.getTenSach());
        string tenB = toLowerAsciiForSort(b.getTenSach());
        if (tenA != tenB) {
            return tenA < tenB;
        }
        return a.getMaSach() < b.getMaSach();
    }
};

// Chien luoc sap xep sach theo Tac gia (A-Z tang dan, khong phan biet hoa thuong)
class SortByAuthorStrategy : public ISortStrategy<Sach> {
public:
    bool shouldComeBefore(const Sach& a, const Sach& b) const override {
        string tgA = toLowerAsciiForSort(a.getTacGia());
        string tgB = toLowerAsciiForSort(b.getTacGia());
        if (tgA != tgB) {
            return tgA < tgB;
        }
        return toLowerAsciiForSort(a.getTenSach()) < toLowerAsciiForSort(b.getTenSach());
    }
};

// Chien luoc sap xep sach theo Nam xuat ban (mac dinh giam dan - sach moi nhat len dau)
class SortByYearStrategy : public ISortStrategy<Sach> {
public:
    SortByYearStrategy(bool asc = false) : ascending(asc) {}

    bool shouldComeBefore(const Sach& a, const Sach& b) const override {
        if (ascending) {
            return a.getNamXB() < b.getNamXB();
        } else {
            return a.getNamXB() > b.getNamXB();
        }
    }

private:
    bool ascending;
};

// Chien luoc sap xep sach theo So luong hien co (giam dan - uu tien sach con nhieu tren gia)
class SortByQuantityStrategy : public ISortStrategy<Sach> {
public:
    bool shouldComeBefore(const Sach& a, const Sach& b) const override {
        return a.getSoLuongHienCo() > b.getSoLuongHienCo();
    }
};

// Chien luoc sap xep sach theo So luot muon (giam dan; bang nhau thi xep phu theo ten sach A-Z)
class SortByBorrowCountStrategy : public ISortStrategy<Sach> {
public:
    bool shouldComeBefore(const Sach& a, const Sach& b) const override {
        if (a.getSoLuotMuon() != b.getSoLuotMuon()) {
            return a.getSoLuotMuon() > b.getSoLuotMuon();
        }
        return toLowerAsciiForSort(a.getTenSach()) < toLowerAsciiForSort(b.getTenSach());
    }
};

// Factory Method khoi tao chien luoc sap xep theo lua chon menu
class SortStrategyFactory {
public:
    static ISortStrategy<Sach>* createStrategy(int choice) {
        switch (choice) {
            case 1:
                return new SortByTitleStrategy();
            case 2:
                return new SortByAuthorStrategy();
            case 3:
                return new SortByYearStrategy(false);
            case 4:
                return new SortByQuantityStrategy();
            case 5:
                return new SortByBorrowCountStrategy();
            default:
                return new SortByTitleStrategy();
        }
    }
};

#endif // BOOK_SORT_STRATEGIES_H
