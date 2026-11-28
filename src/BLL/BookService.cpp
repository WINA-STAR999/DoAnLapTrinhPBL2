#include "../../include/BLL/BookService.h"
#include <cstdio>
#include <cstdlib>
#include <fstream>
#include <iostream>

using namespace std;

// Ham phu tro phan tich 11 truong cua Sach tu mang chuoi
static Sach parseSachFields(string truong[], int batDau) {
    string ma = truong[batDau + 0];
    string ten = truong[batDau + 1];
    string tg = truong[batDau + 2];
    string tl = truong[batDau + 3];
    int nam = atoi(truong[batDau + 4].c_str());
    int tongSL = atoi(truong[batDau + 5].c_str());
    int slHienCo = atoi(truong[batDau + 6].c_str());
    string vt = truong[batDau + 7];
    string bia = truong[batDau + 8];
    string gay = truong[batDau + 9];
    int luotMuon = atoi(truong[batDau + 10].c_str());
    return Sach(ma, ten, tg, tl, nam, tongSL, slHienCo, vt, bia, gay, luotMuon);
}

// Luu trang thai Undo Stack xuong file data/undo_stack.txt de duy tri giua cac lenh goi BLL
static void saveUndoStackFile(const stack<ActionLog>& st) {
    stack<ActionLog> temp = st;
    stack<ActionLog> reversed;
    while (!temp.empty()) {
        reversed.push(temp.top());
        temp.pop();
    }
    ofstream out("data/undo_stack.txt");
    if (!out.is_open()) return;
    while (!reversed.empty()) {
        ActionLog log = reversed.top();
        reversed.pop();
        int typeInt = (log.type == ADD_BOOK) ? 0 : (log.type == UPDATE_BOOK ? 1 : 2);
        out << typeInt << "|" << log.oldState.serializeToFile() << "|" << log.newState.serializeToFile() << "\n";
    }
    out.close();
}

// Nap trang thai Undo Stack tu file data/undo_stack.txt khi khoi tao BookService
static void loadUndoStackFile(stack<ActionLog>& st) {
    while (!st.empty()) st.pop();
    ifstream in("data/undo_stack.txt");
    if (!in.is_open()) return;
    string line;
    while (getline(in, line)) {
        if (line.empty()) continue;
        if (line.back() == '\r') line.pop_back();
        if (line.empty()) continue;

        string truong[23];
        int soTruong = 0;
        string tuTam = "";
        for (int i = 0; i < (int)line.length(); i++) {
            if (line[i] == '|') {
                if (soTruong < 23) {
                    truong[soTruong++] = tuTam;
                    tuTam = "";
                }
            } else {
                tuTam += line[i];
            }
        }
        if (soTruong < 23) {
            truong[soTruong++] = tuTam;
        }
        if (soTruong == 23) {
            int typeInt = atoi(truong[0].c_str());
            ActionType t = (typeInt == 0) ? ADD_BOOK : (typeInt == 1 ? UPDATE_BOOK : DELETE_BOOK);
            Sach oldS = parseSachFields(truong, 1);
            Sach newS = parseSachFields(truong, 12);
            st.push(ActionLog(t, oldS, newS));
        }
    }
    in.close();
}

// Ham chuyen chuoi ky tu ve chu thuong de tim kiem khong phan biet hoa thuong
static string toLowerString(const string& str) {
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

// Ham khoi tao nhan cac phu thuoc qua Dependency Injection
BookService::BookService(BookRepository* bRepo, ILogger* log, TransactionRepository* tRepo)
    : bookRepo(bRepo), logger(log), transRepo(tRepo) {
    loadUndoStackFile(undoStack);
}

// Ham sinh ma nhat ky tiep theo (vi du: LG104)
string BookService::generateHistoryId() const {
    int maxId = 100;
    if (transRepo != nullptr) {
        stack<LichSuGiaoDich> tempStack = transRepo->getHistoryStack();
        while (!tempStack.empty()) {
            string ma = tempStack.top().maLog;
            if (ma.length() >= 5 && ma.substr(0, 2) == "LG") {
                try {
                    int num = stoi(ma.substr(2));
                    if (num > maxId) {
                        maxId = num;
                    }
                } catch (...) {}
            }
            tempStack.pop();
        }
    }
    int nextId = maxId + 1;
    char buffer[15];
    snprintf(buffer, sizeof(buffer), "LG%03d", nextId);
    return string(buffer);
}

// 1. Them sach moi vao kho
void BookService::addBook(const Sach& s) {
    // Kiem tra hop le du lieu bang BookValidator
    BookValidator::validate(s);

    // Kiem tra trung ma sach O(1) qua HashTable
    if (bookRepo->findById(s.getMaSach()) != nullptr) {
        throw BusinessRuleException("Ma sach da ton tai trong he thong: " + s.getMaSach(), "BookService");
    }

    // Them vao repository
    bookRepo->add(s);

    // Day thao tac vao Undo Stack
    undoStack.push(ActionLog(ADD_BOOK, s, s));
    saveUndoStackFile(undoStack);

    // Ghi nhat ky hoat dong
    if (logger != nullptr) {
        logger->logInfo("BookService", "Them sach thanh cong: " + s.getMaSach() + " - " + s.getTenSach());
    }

    // Ghi nhan lich su he thong
    if (transRepo != nullptr) {
        transRepo->pushHistory(LichSuGiaoDich(generateHistoryId(), "THEM_SACH", s.getMaSach(), "ADMIN", DateUtils::getCurrentDate()));
    }
}

// 2. Cap nhat thong tin sach
void BookService::updateBook(const Sach& s) {
    // Kiem tra hop le du lieu sach
    BookValidator::validate(s);

    // Kiem tra xem sach co ton tai trong kho hay khong
    Sach* oldBook = bookRepo->findById(s.getMaSach());
    if (oldBook == nullptr) {
        throw EntityNotFoundException("Khong tim thay sach can cap nhat: " + s.getMaSach(), "BookService");
    }

    // Luu lai trang thai cu de phuc vu Undo
    Sach snapshotCu = *oldBook;

    // Cap nhat trong repository
    bookRepo->update(s);

    // Day vao Undo Stack voi trang thai cu va trang thai moi
    undoStack.push(ActionLog(UPDATE_BOOK, snapshotCu, s));
    saveUndoStackFile(undoStack);

    // Ghi log
    if (logger != nullptr) {
        logger->logInfo("BookService", "Cap nhat sach thanh cong: " + s.getMaSach());
    }

    // Ghi nhan lich su he thong
    if (transRepo != nullptr) {
        transRepo->pushHistory(LichSuGiaoDich(generateHistoryId(), "SUA_SACH", s.getMaSach(), "ADMIN", DateUtils::getCurrentDate()));
    }
}

// 3. Xoa sach khoi kho
void BookService::deleteBook(const string& maSach) {
    // Kiem tra ton tai
    Sach* book = bookRepo->findById(maSach);
    if (book == nullptr) {
        throw EntityNotFoundException("Khong tim thay sach can xoa: " + maSach, "BookService");
    }

    // Quy tac nghiep vu quan trong: Neu sach dang co nguoi muon thi khong duoc phep xoa
    if (book->getSoLuongHienCo() < book->getTongSoLuong()) {
        throw BusinessRuleException("Khong the xoa sach dang co doc gia muon!", "BookService");
    }

    // Kiem tra them trong danh sach giao dich dang muon
    if (transRepo != nullptr && transRepo->isBookBeingBorrowed(maSach)) {
        throw BusinessRuleException("Khong the xoa sach dang co doc gia muon!", "BookService");
    }

    // Luu lai thong tin cu de phuc vu Undo
    Sach snapshot = *book;

    // Xoa khoi repository
    bookRepo->remove(maSach);

    // Day hanh dong DELETE_BOOK vao Undo Stack
    undoStack.push(ActionLog(DELETE_BOOK, snapshot, snapshot));
    saveUndoStackFile(undoStack);

    // Ghi log
    if (logger != nullptr) {
        logger->logInfo("BookService", "Xoa sach thanh cong: " + maSach);
    }

    // Ghi nhan lich su he thong
    if (transRepo != nullptr) {
        transRepo->pushHistory(LichSuGiaoDich(generateHistoryId(), "XOA_SACH", maSach, "ADMIN", DateUtils::getCurrentDate()));
    }
}

// 4. Hoan tac thao tac vua thuc hien gan nhat tren kho sach
void BookService::undoLastAction() {
    if (undoStack.empty()) {
        throw BusinessRuleException("Khong co thao tac nao de Undo!", "BookService");
    }

    // Lay hanh dong gan nhat o dinh ngan xep
    ActionLog log = undoStack.top();
    undoStack.pop();
    saveUndoStackFile(undoStack);

    if (log.type == ADD_BOOK) {
        // Hoan tac cua THEM la XOA sach vua them
        bookRepo->remove(log.newState.getMaSach());
        if (logger != nullptr) {
            logger->logInfo("BookService", "Undo them sach: Da xoa sach " + log.newState.getMaSach());
        }
        if (transRepo != nullptr) {
            transRepo->pushHistory(LichSuGiaoDich(generateHistoryId(), "UNDO_SACH", log.newState.getMaSach(), "ADMIN", DateUtils::getCurrentDate()));
        }
    } else if (log.type == UPDATE_BOOK) {
        // Hoan tac cua SUA la CAP NHAT LAI gia tri cu truoc khi sua
        bookRepo->update(log.oldState);
        if (logger != nullptr) {
            logger->logInfo("BookService", "Undo sua sach: Da phuc hoi trang thai cu cua sach " + log.oldState.getMaSach());
        }
        if (transRepo != nullptr) {
            transRepo->pushHistory(LichSuGiaoDich(generateHistoryId(), "UNDO_SACH", log.oldState.getMaSach(), "ADMIN", DateUtils::getCurrentDate()));
        }
    } else if (log.type == DELETE_BOOK) {
        // Hoan tac cua XOA la THEM LAI cuon sach da bi xoa
        bookRepo->add(log.oldState);
        if (logger != nullptr) {
            logger->logInfo("BookService", "Undo xoa sach: Da phuc hoi sach " + log.oldState.getMaSach());
        }
        if (transRepo != nullptr) {
            transRepo->pushHistory(LichSuGiaoDich(generateHistoryId(), "UNDO_SACH", log.oldState.getMaSach(), "ADMIN", DateUtils::getCurrentDate()));
        }
    }
}

// 5. Tim kiem sach theo ma trong O(1)
Sach* BookService::searchById(const string& maSach) const {
    return bookRepo->findById(maSach);
}

// 6. Tim kiem sach theo tu khoa (ten sach, tac gia, the loai) tuyen tinh O(n)
void BookService::searchByKeyword(const string& keyword, DoublyLinkedList<Sach>& resultList) const {
    resultList.clear();
    string kwLower = toLowerString(keyword);

    Node<Sach>* curr = bookRepo->getBookList().getHead();
    while (curr != nullptr) {
        string tenLower = toLowerString(curr->data.getTenSach());
        string tgLower = toLowerString(curr->data.getTacGia());
        string tlLower = toLowerString(curr->data.getTheLoai());

        // Kiem tra xem tu khoa co xuat hien trong ten sach, tac gia hoac the loai hay khong
        if (tenLower.find(kwLower) != string::npos ||
            tgLower.find(kwLower) != string::npos ||
            tlLower.find(kwLower) != string::npos) {
            resultList.insertTail(curr->data);
        }
        curr = curr->next;
    }
}

// 6a. Tim kiem sach rieng theo truong Ten sach (dung string::find tim chuoi con trong chuoi me)
void BookService::searchByTitle(const string& keyword, DoublyLinkedList<Sach>& resultList) const {
    resultList.clear();
    string kwLower = toLowerString(keyword);

    Node<Sach>* curr = bookRepo->getBookList().getHead();
    while (curr != nullptr) {
        string tenLower = toLowerString(curr->data.getTenSach());
        if (tenLower.find(kwLower) != string::npos) {
            resultList.insertTail(curr->data);
        }
        curr = curr->next;
    }
}

// 6b. Tim kiem sach rieng theo truong Tac gia (dung string::find tim chuoi con trong chuoi me)
void BookService::searchByAuthor(const string& keyword, DoublyLinkedList<Sach>& resultList) const {
    resultList.clear();
    string kwLower = toLowerString(keyword);

    Node<Sach>* curr = bookRepo->getBookList().getHead();
    while (curr != nullptr) {
        string tgLower = toLowerString(curr->data.getTacGia());
        if (tgLower.find(kwLower) != string::npos) {
            resultList.insertTail(curr->data);
        }
        curr = curr->next;
    }
}

// 6c. Tim kiem sach theo chuoi con Ma sach (ho tro khi nguoi dung go mot phan ma nhu "001" hoac "BK0")
void BookService::searchByIdContains(const string& keyword, DoublyLinkedList<Sach>& resultList) const {
    resultList.clear();
    string kwLower = toLowerString(keyword);

    Node<Sach>* curr = bookRepo->getBookList().getHead();
    while (curr != nullptr) {
        string maLower = toLowerString(curr->data.getMaSach());
        if (maLower.find(kwLower) != string::npos) {
            resultList.insertTail(curr->data);
        }
        curr = curr->next;
    }
}

// 7. Sap xep danh sach sach theo chien luoc ISortStrategy (Merge Sort)
void BookService::sortBooks(int strategyChoice) {
    // Su dung Factory Method de tao chien luoc sap xep phu hop
    ISortStrategy<Sach>* strategy = SortStrategyFactory::createStrategy(strategyChoice);
    if (strategy != nullptr) {
        // Merge Sort thuc hien noi lai con tro tai cho nen khong pha vo anh xa trong HashTable
        bookRepo->sort(*strategy);
        delete strategy; // Giai phong con tro tho chien luoc sau khi sap xep xong

        if (logger != nullptr) {
            logger->logInfo("BookService", "Sap xep sach thanh cong theo tieu chi: " + to_string(strategyChoice));
        }
    }
}

// 8. Lay toan bo danh sach sach de hien thi
DoublyLinkedList<Sach>& BookService::getAllBooks() {
    return bookRepo->getBookList();
}

const DoublyLinkedList<Sach>& BookService::getAllBooks() const {
    return bookRepo->getBookList();
}

// 9. Kiem tra co the Undo hay khong
bool BookService::canUndo() const {
    return !undoStack.empty();
}

// 10. Lay so luong hanh dong trong Undo Stack
int BookService::getUndoCount() const {
    return (int)undoStack.size();
}

// 11. Lay danh sach Top N cuon sach duoc muon nhieu nhat (mac dinh limit = 10)
void BookService::getTopBorrowedBooks(DoublyLinkedList<Sach>& resultList, int limit) const {
    // Xoa du lieu cu trong danh sach ket qua truoc khi loc
    resultList.clear();
    if (limit <= 0) {
        return;
    }

    // Buoc 1: Sao chep toan bo sach sang mot danh sach lien ket doi tam
    // Lam nhu vay de khi sap xep khong lam xao tron thu tu danh sach goc trong kho
    DoublyLinkedList<Sach> tempList;
    Node<Sach>* curr = bookRepo->getBookList().getHead();
    while (curr != nullptr) {
        tempList.insertTail(curr->data);
        curr = curr->next;
    }

    // Buoc 2: Sap xep danh sach tam giam dan theo so luot muon bang Merge Sort O(n log n)
    SortByBorrowCountStrategy borrowSortStrategy;
    tempList.mergeSort(borrowSortStrategy);

    // Buoc 3: Duyet tu dau danh sach da sap xep va lay toi da 'limit' cuon sach dau tien
    Node<Sach>* topNode = tempList.getHead();
    int daLay = 0;
    while (topNode != nullptr && daLay < limit) {
        resultList.insertTail(topNode->data);
        topNode = topNode->next;
        daLay++;
    }
}

// Bang anh xa ky tu Base64 sang gia tri 6-bit (tra ve -1 neu khong phai ky tu Base64)
static int layGiaTriBase64(char c) {
    if (c >= 'A' && c <= 'Z') return c - 'A';
    if (c >= 'a' && c <= 'z') return c - 'a' + 26;
    if (c >= '0' && c <= '9') return c - '0' + 52;
    if (c == '+') return 62;
    if (c == '/') return 63;
    return -1;
}

// Lam sach ten file anh: giu nguyen ten file goc nhung chi lay ky tu an toan (chu, so, '_', '-', '.')
static string lamSachTenFileAnh(const string& tenFileGoc) {
    // Neu duong dan co chua '/' hoac '\' thi chi cat lay phan ten file o cuoi
    string ten = tenFileGoc;
    for (int i = (int)tenFileGoc.length() - 1; i >= 0; i--) {
        if (tenFileGoc[i] == '/' || tenFileGoc[i] == '\\') {
            ten = tenFileGoc.substr(i + 1);
            break;
        }
    }

    string ketQua = "";
    for (int i = 0; i < (int)ten.length(); i++) {
        char c = ten[i];
        if ((c >= 'a' && c <= 'z') ||
            (c >= 'A' && c <= 'Z') ||
            (c >= '0' && c <= '9') ||
            c == '_' || c == '-' || c == '.') {
            ketQua += c;
        } else if (c == ' ') {
            ketQua += '_';
        }
    }

    // Khong cho phep chuoi ".." hoac ten bat dau bang dau cham
    while (ketQua.find("..") != string::npos) {
        int viTri = (int)ketQua.find("..");
        ketQua.replace(viTri, 2, "_");
    }
    while (!ketQua.empty() && ketQua[0] == '.') {
        ketQua.erase(0, 1);
    }

    return ketQua;
}

// 12. Giai ma Base64 va luu anh bia / anh gay xuong data/images/ thong qua BookRepository
string BookService::saveBookImage(const string& loaiAnh, const string& tenFileGoc, const string& duLieuBase64) {
    if (loaiAnh != "covers" && loaiAnh != "spines") {
        throw ValidationException("Loai anh khong hop le (chi chap nhan covers hoac spines)!", "BookService");
    }

    string tenFileSach = lamSachTenFileAnh(tenFileGoc);
    if (tenFileSach.empty()) {
        throw ValidationException("Ten file anh khong hop le!", "BookService");
    }

    // Kiem tra phan mo rong cua file anh (.png, .jpg, .jpeg, .webp)
    string tenThuong = toLowerString(tenFileSach);
    bool duoiHopLe = false;
    int len = (int)tenThuong.length();
    if (len > 4 && (tenThuong.substr(len - 4) == ".png" || tenThuong.substr(len - 4) == ".jpg")) {
        duoiHopLe = true;
    } else if (len > 5 && (tenThuong.substr(len - 5) == ".jpeg" || tenThuong.substr(len - 5) == ".webp")) {
        duoiHopLe = true;
    }
    if (!duoiHopLe) {
        throw ValidationException("Dinh dang anh khong ho tro (chi nhan .png, .jpg, .jpeg, .webp)!", "BookService");
    }

    // Bo qua tien to "data:image/...;base64," neu co
    int viTriBatDau = 0;
    size_t viTriPhay = duLieuBase64.find(',');
    if (viTriPhay != string::npos) {
        viTriBatDau = (int)viTriPhay + 1;
    }

    int doDaiChuoi = (int)duLieuBase64.length() - viTriBatDau;
    if (doDaiChuoi <= 0) {
        throw ValidationException("Du lieu anh Base64 bị trống!", "BookService");
    }

    // Cap phat mang byte tho de chua du lieu sau khi giai ma Base64
    int kichThuocToiDa = (doDaiChuoi * 3) / 4 + 4;
    unsigned char* boDem = new unsigned char[kichThuocToiDa];
    int soByte = 0;

    unsigned int nhom4 = 0;
    int demKyTu = 0;

    for (int i = viTriBatDau; i < (int)duLieuBase64.length(); i++) {
        char c = duLieuBase64[i];
        if (c == '=' || c == '\r' || c == '\n' || c == ' ' || c == '\t') {
            continue;
        }
        int gt = layGiaTriBase64(c);
        if (gt < 0) {
            continue;
        }
        nhom4 = (nhom4 << 6) | (unsigned int)gt;
        demKyTu++;
        if (demKyTu == 4) {
            boDem[soByte++] = (unsigned char)((nhom4 >> 16) & 0xFF);
            boDem[soByte++] = (unsigned char)((nhom4 >> 8) & 0xFF);
            boDem[soByte++] = (unsigned char)(nhom4 & 0xFF);
            nhom4 = 0;
            demKyTu = 0;
        }
    }

    // Xu ly cac ky tu du cuoi cung (khi co padding '=')
    if (demKyTu == 2) {
        boDem[soByte++] = (unsigned char)((nhom4 >> 4) & 0xFF);
    } else if (demKyTu == 3) {
        boDem[soByte++] = (unsigned char)((nhom4 >> 10) & 0xFF);
        boDem[soByte++] = (unsigned char)((nhom4 >> 2) & 0xFF);
    }

    if (soByte <= 0) {
        delete[] boDem;
        throw ValidationException("Khong the giai ma du lieu anh!", "BookService");
    }

    // Tach phan ten va phan mo rong cua file de tu dong them hau to _1, _2... neu bi trung ten
    string phanTen = tenFileSach;
    string phanDuoi = "";
    int viTriChamCuoi = -1;
    for (int i = (int)tenFileSach.length() - 1; i >= 0; i--) {
        if (tenFileSach[i] == '.') {
            viTriChamCuoi = i;
            break;
        }
    }
    if (viTriChamCuoi > 0) {
        phanTen = tenFileSach.substr(0, viTriChamCuoi);
        phanDuoi = tenFileSach.substr(viTriChamCuoi);
    }

    // Kiem tra trung ten file qua BookRepository (DAL); neu trung thi tu dong doi ten tang dan
    string duongDanLuu = "data/images/" + loaiAnh + "/" + tenFileSach;
    int chiSoTrung = 1;
    while (bookRepo->imageFileExists(duongDanLuu)) {
        duongDanLuu = "data/images/" + loaiAnh + "/" + phanTen + "_" + to_string(chiSoTrung) + phanDuoi;
        chiSoTrung++;
    }

    try {
        bookRepo->saveImageFile(duongDanLuu, boDem, soByte);
    } catch (...) {
        delete[] boDem;
        throw;
    }

    delete[] boDem;

    if (logger != nullptr) {
        logger->logInfo("BookService", "Da luu file anh sach vao kho: " + duongDanLuu);
    }

    return duongDanLuu;
}

// 13. Doc file anh bia / anh gay tu BookRepository va ma hoa sang Base64
bool BookService::readBookImageBase64(const string& duongDanFile, string& outBase64) const {
    outBase64 = "";
    if (duongDanFile.find("data/images/") != 0 || duongDanFile.find("..") != string::npos) {
        return false;
    }

    unsigned char* buffer = nullptr;
    int len = 0;
    if (!bookRepo->readImageFile(duongDanFile, buffer, len) || buffer == nullptr || len <= 0) {
        return false;
    }

    static const char B64_TABLE[] =
        "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

    outBase64.reserve(((len + 2) / 3) * 4);
    int i = 0;
    while (i < len) {
        unsigned int octetA = i < len ? buffer[i++] : 0;
        unsigned int octetB = i < len ? buffer[i++] : 0;
        unsigned int octetC = i < len ? buffer[i++] : 0;

        unsigned int triple = (octetA << 16) + (octetB << 8) + octetC;

        outBase64 += B64_TABLE[(triple >> 18) & 0x3F];
        outBase64 += B64_TABLE[(triple >> 12) & 0x3F];
        outBase64 += (i > len + 1) ? '=' : B64_TABLE[(triple >> 6) & 0x3F];
        outBase64 += (i > len) ? '=' : B64_TABLE[triple & 0x3F];
    }

    int mod = len % 3;
    if (mod == 1 && outBase64.length() >= 2) {
        outBase64[outBase64.length() - 1] = '=';
        outBase64[outBase64.length() - 2] = '=';
    } else if (mod == 2 && outBase64.length() >= 1) {
        outBase64[outBase64.length() - 1] = '=';
    }

    delete[] buffer;
    return true;
}
