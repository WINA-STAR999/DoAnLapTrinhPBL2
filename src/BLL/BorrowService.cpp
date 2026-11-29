#include "../../include/BLL/BorrowService.h"
#include <cstdio>
#include <iostream>

using namespace std;

// Ham phu tro chuyen chuoi ky tu ASCII ve chu thuong de tim kiem khong phan biet hoa thuong
static string toLowerBorrowStr(const string& str) {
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

// 1. Muon sach
GiaoDich* BorrowService::borrowBook(const string& maDocGia, const string& maSach,
                                    const string& ngayMuon, const string& hanTra,
                                    bool autoEnqueueIfOut) {
    // 1. Kiem tra dinh dang ngay muon bang TransactionValidator
    TransactionValidator::validateDate(ngayMuon);

    // Neu nguoi dung co nhap han tra thi kiem tra dinh dang va dam bao hanTra >= ngayMuon
    if (!hanTra.empty()) {
        TransactionValidator::validateDateRange(ngayMuon, hanTra);
    }

    // 2. Kiem tra su ton tai cua doc gia trong O(1) qua bang bam
    NguoiDung* user = readerRepo->findById(maDocGia);
    if (user == nullptr) {
        throw EntityNotFoundException("Khong tim thay doc gia voi ma: " + maDocGia, "BorrowService");
    }

    // Rang buoc: Chi doc gia (READER) moi duoc phep muon sach
    if (user->layVaiTro() != "READER") {
        throw BusinessRuleException("Chi nguoi dung co vai tro Doc Gia (READER) moi co the muon sach!", "BorrowService");
    }

    // Rang buoc: Doc gia khong the muon cung 1 cuon sach 2 lan khi chua tra
    if (transRepo->findActiveTransaction(maDocGia, maSach) != nullptr) {
        throw BusinessRuleException("Doc gia dang muon cuon sach nay va chua tra!", "BorrowService");
    }

    // 3. Kiem tra su ton tai cua sach trong O(1) qua bang bam
    Sach* sach = bookRepo->findById(maSach);
    if (sach == nullptr) {
        throw EntityNotFoundException("Khong tim thay sach voi ma: " + maSach, "BorrowService");
    }

    // 4. Xu ly theo so luong sach hien co tren gia
    if (sach->getSoLuongHienCo() > 0) {
        // Xac dinh han tra sach: neu khong truyen hanTra thi tu dong tinh = ngayMuon + maxBorrowDays trong config.ini
        string hanTraApDung = hanTra;
        if (hanTraApDung.empty()) {
            int maxDays = ConfigManager::getInstance().getMaxBorrowDays();
            hanTraApDung = DateUtils::addDays(ngayMuon, maxDays);
        }

        // Giam 1 quyen sach tren gia, dong thoi tang so luot muon len 1 de thong ke Top 10
        sach->giamSoLuongHienCo();
        sach->tangSoLuotMuon();
        bookRepo->saveToFile();

        // Sinh ma giao dich moi va them vao TransactionRepository
        string maGD = generateTransactionId();
        GiaoDich gd(maGD, maDocGia, maSach, ngayMuon, hanTraApDung, "CHUA_TRA", "DANG_MUON");
        transRepo->add(gd);

        // Day vao ngan xep LichSuGiaoDich (LIFO)
        string maLog = generateHistoryId();
        LichSuGiaoDich log(maLog, "MUON_SACH", maSach, maDocGia, ngayMuon);
        transRepo->pushHistory(log);

        // Ghi nhat ky hoat dong
        if (logger != nullptr) {
            logger->logInfo("BorrowService", "Muon sach thanh cong: " + maDocGia + " muon " + maSach + " (Ma GD: " + maGD + ", Han tra: " + hanTraApDung + ")");
        }

        return transRepo->findById(maGD);
    } else {
        // Truong hop sach da het tren gia (soLuongHienCo == 0)
        if (autoEnqueueIfOut) {
            // Kiem tra neu doc gia da dang ky trong hang doi cua sach nay thi khong enqueue lai
            if (transRepo->isReaderInWaitQueue(maDocGia, maSach)) {
                throw BusinessRuleException("Doc gia da nam trong hang doi cho cua cuon sach nay!", "BorrowService");
            }

            // Xep vao cuoi hang doi cho (FIFO) va dong bo xuong waitlist_queue.txt
            YeuCauMuon req(maDocGia, maSach, ngayMuon);
            transRepo->enqueueWaitlist(req);

            if (logger != nullptr) {
                logger->logInfo("BorrowService", "Sach " + maSach + " het tren gia: Da them doc gia " + maDocGia + " vao hang doi cho (FIFO)");
            }
        }
        return nullptr;
    }
}

// Ham khoi tao nhan cac phu thuoc thong qua Constructor Dependency Injection
BorrowService::BorrowService(BookRepository* bRepo, ReaderRepository* rRepo,
                             TransactionRepository* tRepo, ILogger* log)
    : bookRepo(bRepo), readerRepo(rRepo), transRepo(tRepo), logger(log) {}

// Ham sinh ma giao dich tiep theo (vi du: GD001, GD002, GD004...)
string BorrowService::generateTransactionId() const {
    int maxId = 0;
    Node<GiaoDich>* curr = transRepo->getTransactionList().getHead();
    while (curr != nullptr) {
        string ma = curr->data.getMaGD();
        if (ma.length() >= 5 && ma.substr(0, 2) == "GD") {
            try {
                int num = stoi(ma.substr(2));
                if (num > maxId) {
                    maxId = num;
                }
            } catch (...) {}
        }
        curr = curr->next;
    }

    int nextId = maxId + 1;
    char buffer[15];
    snprintf(buffer, sizeof(buffer), "GD%03d", nextId);
    return string(buffer);
}

// Ham sinh ma nhat ky tiep theo (vi du: LG101, LG104...)
string BorrowService::generateHistoryId() const {
    int maxId = 100;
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

    int nextId = maxId + 1;
    char buffer[15];
    snprintf(buffer, sizeof(buffer), "LG%03d", nextId);
    return string(buffer);
}

// 2. Tra sach
int BorrowService::returnBook(const string& maGD, const string& ngayTraThucTe) {
    // 1. Kiem tra dinh dang ngay tra thuc te bang TransactionValidator
    TransactionValidator::validateDate(ngayTraThucTe);

    // 2. Tim kiem giao dich theo maGD
    GiaoDich* gd = transRepo->findById(maGD);
    if (gd == nullptr) {
        throw EntityNotFoundException("Khong tim thay giao dich voi ma: " + maGD, "BorrowService");
    }

    if (gd->getTrangThai() == "DA_TRA") {
        throw BusinessRuleException("Giao dich nay da duoc tra sach truoc do!", "BorrowService");
    }

    // 3. Tinh so ngay qua han giua hanTra va ngayTraThucTe
    int soNgayTre = DateUtils::diffDays(gd->getHanTra(), ngayTraThucTe);
    string loaiLichSu = (soNgayTre > 0) ? "TRA_SACH_TRE" : "TRA_SACH_DUNG_HAN";

    // 4. Cap nhat thong tin giao dich sang DA_TRA
    gd->setNgayTraThucTe(ngayTraThucTe);
    gd->setTrangThai("DA_TRA");
    transRepo->saveTransactionsToFile();

    // 5. Tang so luong sach tren gia len 1
    Sach* sach = bookRepo->findById(gd->getMaSach());
    if (sach != nullptr) {
        sach->tangSoLuongHienCo();
        bookRepo->saveToFile();
    }

    // 6. Ghi vao History Stack
    string maLog = generateHistoryId();
    LichSuGiaoDich log(maLog, loaiLichSu, gd->getMaSach(), gd->getMaDocGia(), ngayTraThucTe);
    transRepo->pushHistory(log);

    if (logger != nullptr) {
        logger->logInfo("BorrowService", "Tra sach thanh cong: " + maGD + " (Tre: " + to_string(soNgayTre) + " ngay)");
    }

    // 7. Kiem tra hang doi cho: Khong tu dong cap sach ma giu lai trong waitQueue de Thu thu xac nhan cho muon
    if (transRepo->hasWaitingForBook(gd->getMaSach())) {
        if (logger != nullptr) {
            logger->logInfo("BorrowService", "Sach " + gd->getMaSach() + " da ranh tren ke: Cho thu thu xac nhan cap sach cho doc gia trong hang doi");
        }
    }

    return soNgayTre;
}

// 2b. Xac nhan cho doc gia trong danh sach dat cho muon sach khi sach da ranh
GiaoDich* BorrowService::approveWaitlistRequest(const string& maDocGia, const string& maSach,
                                                const string& ngayMuon, const string& hanTra) {
    // 1. Kiem tra dinh dang ngay muon
    TransactionValidator::validateDate(ngayMuon);

    // 2. Kiem tra su ton tai cua doc gia trong O(1) qua bang bam
    NguoiDung* user = readerRepo->findById(maDocGia);
    if (user == nullptr) {
        throw EntityNotFoundException("Khong tim thay doc gia voi ma: " + maDocGia, "BorrowService");
    }
    if (user->layVaiTro() != "READER") {
        throw BusinessRuleException("Chi nguoi dung co vai tro Doc Gia (READER) moi co the muon sach!", "BorrowService");
    }

    // 3. Kiem tra su ton tai va tinh trang san sang cua sach trong O(1) qua bang bam
    Sach* sach = bookRepo->findById(maSach);
    if (sach == nullptr) {
        throw EntityNotFoundException("Khong tim thay sach voi ma: " + maSach, "BorrowService");
    }
    if (sach->getSoLuongHienCo() <= 0) {
        throw BusinessRuleException("Sach " + maSach + " hien chua co san tren ke de xac nhan cho muon!", "BorrowService");
    }

    // 4. Kiem tra doc gia co thuc su dang nam trong hang doi cho cua cuon sach nay hay khong
    if (!transRepo->isReaderInWaitQueue(maDocGia, maSach)) {
        throw EntityNotFoundException("Khong tim thay yeu cau dat cho cua doc gia " + maDocGia + " doi voi sach " + maSach, "BorrowService");
    }

    // 5. Kiem tra doc gia khong dang muon cung cuon sach nay
    if (transRepo->findActiveTransaction(maDocGia, maSach) != nullptr) {
        throw BusinessRuleException("Doc gia dang muon cuon sach nay va chua tra!", "BorrowService");
    }

    // 6. Xac dinh han tra sach: uu tien hanTra truyen vao, neu de trong thi tinh theo maxBorrowDays trong config.ini
    string hanTraApDung = hanTra;
    if (hanTraApDung.empty()) {
        int maxDays = ConfigManager::getInstance().getMaxBorrowDays();
        hanTraApDung = DateUtils::addDays(ngayMuon, maxDays);
    } else {
        TransactionValidator::validateDateRange(ngayMuon, hanTraApDung);
    }

    // 7. Lap phieu muon chinh thuc truoc, neu thanh cong moi go bo yeu cau khoi hang doi cho
    GiaoDich* gd = borrowBook(maDocGia, maSach, ngayMuon, hanTraApDung, false);
    if (gd == nullptr) {
        throw BusinessRuleException("Khong the lap phieu muon tu danh sach cho!", "BorrowService");
    }

    // 8. Go bo yeu cau vua duoc duyet khoi hang doi FIFO va luu xuong waitlist_queue.txt
    YeuCauMuon removedReq;
    transRepo->removeWaitlistRequest(maDocGia, maSach, removedReq);

    if (logger != nullptr) {
        logger->logInfo("BorrowService", "Thu thu xac nhan cap sach tu hang doi: " + maDocGia + " muon " + maSach + " (Ma GD: " + gd->getMaGD() + ", Han tra: " + hanTraApDung + ")");
    }

    return gd;
}

// 3. Lay danh sach tat ca cac giao dich dang muon
void BorrowService::getActiveTransactions(DoublyLinkedList<GiaoDich>& resultList) const {
    resultList.clear();
    Node<GiaoDich>* curr = transRepo->getTransactionList().getHead();
    while (curr != nullptr) {
        if (curr->data.getTrangThai() == "DANG_MUON") {
            resultList.insertTail(curr->data);
        }
        curr = curr->next;
    }
}

// 4. Lay danh sach giao dich cua mot doc gia
void BorrowService::getTransactionsByReader(const string& maDocGia, DoublyLinkedList<GiaoDich>& resultList) const {
    resultList.clear();
    Node<GiaoDich>* curr = transRepo->getTransactionList().getHead();
    while (curr != nullptr) {
        if (curr->data.getMaDocGia() == maDocGia) {
            resultList.insertTail(curr->data);
        }
        curr = curr->next;
    }
}

// 5. Lay lich su giao dich ca nhan cua mot doc gia
void BorrowService::getHistoryByReader(const string& maDocGia, DoublyLinkedList<LichSuGiaoDich>& resultList) const {
    resultList.clear();
    stack<LichSuGiaoDich> tempStack = transRepo->getHistoryStack();
    while (!tempStack.empty()) {
        const LichSuGiaoDich& log = tempStack.top();
        if (log.maDocGia == maDocGia) {
            resultList.insertTail(log);
        }
        tempStack.pop();
    }
}

// 6. Truy cap hang doi cho
queue<YeuCauMuon>& BorrowService::getWaitQueue() {
    return transRepo->getWaitQueue();
}

const queue<YeuCauMuon>& BorrowService::getWaitQueue() const {
    return transRepo->getWaitQueue();
}

// 7. Truy cap ngan xep lich su
stack<LichSuGiaoDich>& BorrowService::getHistoryStack() {
    return transRepo->getHistoryStack();
}

const stack<LichSuGiaoDich>& BorrowService::getHistoryStack() const {
    return transRepo->getHistoryStack();
}

// 8. Lay toan bo danh sach giao dich thong qua tang BLL
const DoublyLinkedList<GiaoDich>& BorrowService::getAllTransactions() const {
    return transRepo->getTransactionList();
}

// Tim giao dich theo ma giao dich thong qua tang BLL
GiaoDich* BorrowService::getTransactionById(const string& maGD) const {
    return transRepo->findById(maGD);
}

// 9. Lay danh sach cac phieu dang muon (DANG_MUON) cua mot doc gia cu the
void BorrowService::getActiveTransactionsByReader(const string& maDocGia, DoublyLinkedList<GiaoDich>& resultList) const {
    resultList.clear();
    // Duyet danh sach lien ket doi giao dich va loc theo maDocGia + trangThai DANG_MUON
    Node<GiaoDich>* curr = transRepo->getTransactionList().getHead();
    while (curr != nullptr) {
        if (curr->data.getMaDocGia() == maDocGia && curr->data.getTrangThai() == "DANG_MUON") {
            resultList.insertTail(curr->data);
        }
        curr = curr->next;
    }
}

// 10a. Tim kiem phieu dang muon cua doc gia theo Ma phieu (duyet tuyen tinh O(n))
void BorrowService::searchActiveBorrowsByTicketId(const string& maDocGia, const string& keyword,
                                                  DoublyLinkedList<GiaoDich>& resultList) const {
    resultList.clear();
    string kwLower = toLowerBorrowStr(keyword);

    Node<GiaoDich>* curr = transRepo->getTransactionList().getHead();
    while (curr != nullptr) {
        if (curr->data.getMaDocGia() == maDocGia && curr->data.getTrangThai() == "DANG_MUON") {
            string maGDLower = toLowerBorrowStr(curr->data.getMaGD());
            if (maGDLower.find(kwLower) != string::npos) {
                resultList.insertTail(curr->data);
            }
        }
        curr = curr->next;
    }
}

// 10b. Tim kiem phieu dang muon cua doc gia theo Ma sach (duyet tuyen tinh O(n))
void BorrowService::searchActiveBorrowsByBookId(const string& maDocGia, const string& keyword,
                                                DoublyLinkedList<GiaoDich>& resultList) const {
    resultList.clear();
    string kwLower = toLowerBorrowStr(keyword);

    Node<GiaoDich>* curr = transRepo->getTransactionList().getHead();
    while (curr != nullptr) {
        if (curr->data.getMaDocGia() == maDocGia && curr->data.getTrangThai() == "DANG_MUON") {
            string maSachLower = toLowerBorrowStr(curr->data.getMaSach());
            if (maSachLower.find(kwLower) != string::npos) {
                resultList.insertTail(curr->data);
            }
        }
        curr = curr->next;
    }
}

// 10c. Tim kiem phieu dang muon cua doc gia theo Ten sach
// Duyet cac phieu dang muon cua doc gia, tra cuu Sach* O(1) qua HashTable trong BookRepository de so khop tenSach
void BorrowService::searchActiveBorrowsByBookTitle(const string& maDocGia, const string& keyword,
                                                   DoublyLinkedList<GiaoDich>& resultList) const {
    resultList.clear();
    string kwLower = toLowerBorrowStr(keyword);

    Node<GiaoDich>* curr = transRepo->getTransactionList().getHead();
    while (curr != nullptr) {
        if (curr->data.getMaDocGia() == maDocGia && curr->data.getTrangThai() == "DANG_MUON") {
            Sach* sach = bookRepo->findById(curr->data.getMaSach());
            if (sach != nullptr) {
                string tenSachLower = toLowerBorrowStr(sach->getTenSach());
                if (tenSachLower.find(kwLower) != string::npos) {
                    resultList.insertTail(curr->data);
                }
            }
        }
        curr = curr->next;
    }
}
