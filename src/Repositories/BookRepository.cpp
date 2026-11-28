#include "../../include/Repositories/BookRepository.h"
#include <fstream>
#include <iostream>

using namespace std;

// Ham tao: khoi tao bang bam voi kich thuoc tu ConfigManager va doc du lieu san co
BookRepository::BookRepository(const string& path)
    : bookHash(ConfigManager::getInstance().getHashTableSize()) {
    if (path.empty()) {
        filePath = ConfigManager::getInstance().getBooksPath();
    } else {
        filePath = path;
    }
    loadFromFile();
}

// Them sach moi vao kho
void BookRepository::add(const Sach& s) {
    // 1. Chen sach vao cuoi danh sach lien ket doi de luu tru thuc the
    // Phuong thuc insertTail tra ve con tro Sach* tro truc tiep vao du lieu ben trong Node
    Sach* ptr = bookList.insertTail(s);

    // 2. Day ngay dia chi Sach* nay vao HashTable de phuc vu tim kiem O(1)
    bookHash.insert(s.getMaSach(), ptr);

    // 3. Dong bo du lieu moi xuong file books.txt
    saveToFile();
}

// Cap nhat thong tin sach da co trong kho
void BookRepository::update(const Sach& s) {
    // Tim dia chi cua cuon sach can cap nhat trong bang bam O(1)
    Sach* ptr = bookHash.search(s.getMaSach());
    if (ptr == nullptr) {
        throw EntityNotFoundException("Khong tim thay sach voi ma: " + s.getMaSach(), "BookRepository");
    }

    // Cap nhat truc tiep cac gia tri vao doi tuong tai dia chi ptr (in-place)
    // Nho vay, dia chi ptr van giu nguyen va anh xa trong HashTable van hoan toan chinh xac
    *ptr = s;

    // Dong bo thay doi xuong file
    saveToFile();
}

// Xoa mot cuon sach khoi kho dua tren ma sach
bool BookRepository::remove(const string& maSach) {
    // Kiem tra su ton tai cua sach trong bang bam
    Sach* ptr = bookHash.search(maSach);
    if (ptr == nullptr) {
        return false;
    }

    // 1. Xoa khoi bang bam de vo hieu hoa tra cuu O(1)
    bookHash.remove(maSach);

    // 2. Duyet danh sach lien ket doi de tim va xoa node tuong ung
    Node<Sach>* curr = bookList.getHead();
    while (curr != nullptr) {
        if (curr->data.getMaSach() == maSach) {
            bookList.removeNode(curr);
            break;
        }
        curr = curr->next;
    }

    // 3. Luu lai danh sach sau khi da xoa xuong tap tin
    saveToFile();
    return true;
}

// Tra cuu sach theo ma sach bang bang bam O(1)
Sach* BookRepository::findById(const string& maSach) {
    return bookHash.search(maSach);
}

// Doc toan bo danh sach sach tu file data/books.txt
void BookRepository::loadFromFile() {
    clear(); // Don dep bo nho truoc khi nap du lieu moi

    ifstream file(filePath);
    if (!file.is_open()) {
        throw FileIOException("Khong the mo file de doc: " + filePath, "BookRepository");
    }

    string line;
    while (getline(file, line)) {
        // Bo qua cac dong trong hoac dong chua ky tu xuong dong cua Windows
        if (line.empty()) continue;
        if (line.back() == '\r') {
            line.pop_back();
        }
        if (line.empty()) continue;

        // Tach cac truong du lieu bang ky tu '|' (toi da 11 truong, ho tro tuong thich nguoc 10 truong va 8 truong)
        string truong[11];
        int soTruong = 0;
        string tuTam = "";

        for (int i = 0; i < (int)line.length(); i++) {
            if (line[i] == '|') {
                if (soTruong < 11) {
                    truong[soTruong++] = tuTam;
                    tuTam = "";
                }
            } else {
                tuTam += line[i];
            }
        }
        if (soTruong < 11) {
            truong[soTruong++] = tuTam;
        }

        // Chap nhan ban ghi 11 truong (moi nhat), 10 truong (chua co luot muon) hoac 8 truong (cu nhat)
        if (soTruong == 11 || soTruong == 10 || soTruong == 8) {
            string ma = truong[0];
            string ten = truong[1];
            string tg = truong[2];
            string tl = truong[3];
            int nam = 0;
            int tongSL = 0;
            int slHienCo = 0;
            int luotMuon = 0;

            try {
                nam = stoi(truong[4]);
                tongSL = stoi(truong[5]);
                slHienCo = stoi(truong[6]);
                // Neu co truong thu 11 thi doc so luot muon, nguoc lai mac dinh la 0
                if (soTruong == 11 && !truong[10].empty()) {
                    luotMuon = stoi(truong[10]);
                }
            } catch (...) {
                // Bo qua dong neu co loi chuyen doi so
                continue;
            }

            string vt = truong[7];
            string bia = "";
            string gay = "";
            // Neu co tu 10 truong tro len thi doc duong dan anh bia va anh gay
            if (soTruong >= 10) {
                bia = truong[8];
                gay = truong[9];
            }

            // Tao doi tuong sach moi (neu bia/gay rong thi ham tao tu dong tro ve anh mac dinh)
            Sach s(ma, ten, tg, tl, nam, tongSL, slHienCo, vt, bia, gay, luotMuon);

            // Chen sach vao cuoi danh sach lien ket doi va lay dia chi Sach* cua node do
            Sach* ptr = bookList.insertTail(s);

            // Day ngay dia chi Sach* vao HashTable de phuc vu tra cuu O(1)
            bookHash.insert(ma, ptr);
        }
    }
    file.close();
}

// Ghi toan bo danh sach sach tu RAM xuong file
void BookRepository::saveToFile() {
    ofstream file(filePath);
    if (!file.is_open()) {
        throw FileIOException("Khong the mo file de ghi: " + filePath, "BookRepository");
    }

    // Duyet danh sach lien ket doi tu dau den cuoi de ghi tung ban ghi
    Node<Sach>* curr = bookList.getHead();
    while (curr != nullptr) {
        file << curr->data.serializeToFile() << "\n";
        curr = curr->next;
    }
    file.close();
}

// Lay danh sach lien ket doi de duyet
DoublyLinkedList<Sach>& BookRepository::getBookList() {
    return bookList;
}

const DoublyLinkedList<Sach>& BookRepository::getBookList() const {
    return bookList;
}

// Sap xep danh sach sach theo chien luoc ISortStrategy (Merge Sort)
void BookRepository::sort(const ISortStrategy<Sach>& strategy) {
    // Merge Sort tai cho chi noi lai cac con tro next/prev cua cac Node trong DoublyLinkedList
    // Dia chi bo nho cua cac doi tuong Sach van giu nguyen nen cac con tro Sach* trong HashTable van dung
    bookList.mergeSort(strategy);
}

// Lay so luong dau sach
int BookRepository::getCount() const {
    return bookList.size();
}

// Kiem tra su ton tai cua sach theo ma
bool BookRepository::exists(const string& maSach) const {
    return bookHash.search(maSach) != nullptr;
}

// Xoa toan bo du lieu trong bo nho RAM
void BookRepository::clear() {
    bookHash.clear();
    bookList.clear();
}

// Ghi du lieu anh nhi phan xuong thu muc data/images/
void BookRepository::saveImageFile(const string& duongDanFile, const unsigned char* duLieu, int kichThuoc) {
    if (duLieu == nullptr || kichThuoc <= 0) {
        throw FileIOException("Du lieu anh rong hoac khong hop le!", "BookRepository");
    }

    // Mo file o che do nhi phan de ghi de toan bo byte cua anh
    ofstream file(duongDanFile.c_str(), ios::binary | ios::trunc);
    if (!file.is_open()) {
        throw FileIOException("Khong the mo file anh de ghi: " + duongDanFile, "BookRepository");
    }

    file.write((const char*)duLieu, kichThuoc);
    if (!file.good()) {
        file.close();
        throw FileIOException("Loi trong qua trinh ghi file anh: " + duongDanFile, "BookRepository");
    }
    file.close();
}

// Kiem tra su ton tai cua file anh trong thu muc data/images/
bool BookRepository::imageFileExists(const string& duongDanFile) const {
    ifstream file(duongDanFile.c_str());
    if (file.is_open()) {
        file.close();
        return true;
    }
    return false;
}

// Doc du lieu anh nhi phan tu thu muc data/images/ vao mang cap phat dong
bool BookRepository::readImageFile(const string& duongDanFile, unsigned char*& outDuLieu, int& outKichThuoc) const {
    outDuLieu = nullptr;
    outKichThuoc = 0;

    ifstream file(duongDanFile.c_str(), ios::binary | ios::ate);
    if (!file.is_open()) {
        return false;
    }

    streamsize size = file.tellg();
    if (size <= 0) {
        file.close();
        return false;
    }

    file.seekg(0, ios::beg);
    outKichThuoc = (int)size;
    outDuLieu = new unsigned char[outKichThuoc];

    if (!file.read((char*)outDuLieu, size)) {
        delete[] outDuLieu;
        outDuLieu = nullptr;
        outKichThuoc = 0;
        file.close();
        return false;
    }

    file.close();
    return true;
}
