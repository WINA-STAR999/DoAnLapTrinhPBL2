#include "../../include/BLL/BorrowService.h"
#include <cstdio>

using namespace std;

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

BorrowService::BorrowService(BookRepository* bRepo, ReaderRepository* rRepo,
                             TransactionRepository* tRepo, ILogger* log)
    : bookRepo(bRepo), readerRepo(rRepo), transRepo(tRepo), logger(log) {}

GiaoDich* BorrowService::borrowBook(const string& maDocGia, const string& maSach,
                                    const string& ngayMuon, bool autoEnqueueIfOut) {
    TransactionValidator::validateDate(ngayMuon);

    NguoiDung* user = readerRepo->findById(maDocGia);
    if (user == nullptr) {
        throw EntityNotFoundException("Khong tim thay doc gia voi ma: " + maDocGia, "BorrowService");
    }

    // Chi doc gia (READER) moi duoc phep muon sach
    if (user->layVaiTro() != "READER") {
        throw BusinessRuleException("Chi nguoi dung co vai tro Doc Gia (READER) moi co the muon sach!", "BorrowService");
    }

    // Khong cho muon cung 1 cuon sach 2 lan khi chua tra
    if (transRepo->findActiveTransaction(maDocGia, maSach) != nullptr) {
        throw BusinessRuleException("Doc gia dang muon cuon sach nay va chua tra!", "BorrowService");
    }

    Sach* sach = bookRepo->findById(maSach);
    if (sach == nullptr) {
        throw EntityNotFoundException("Khong tim thay sach voi ma: " + maSach, "BorrowService");
    }

    if (sach->getSoLuongHienCo() > 0) {
        int maxDays = ConfigManager::getInstance().getMaxBorrowDays();
        string hanTraApDung = DateUtils::addDays(ngayMuon, maxDays);

        sach->giamSoLuongHienCo();
        sach->tangSoLuotMuon();
        bookRepo->saveToFile();

        string maGD = generateTransactionId();
        GiaoDich gd(maGD, maDocGia, maSach, ngayMuon, hanTraApDung, "CHUA_TRA", "DANG_MUON");
        transRepo->add(gd);

        string maLog = generateHistoryId();
        LichSuGiaoDich log(maLog, "MUON_SACH", maSach, maDocGia, ngayMuon);
        transRepo->pushHistory(log);

        if (logger != nullptr) {
            logger->logInfo("BorrowService", "Muon sach thanh cong: " + maDocGia + " muon " + maSach + " (Ma GD: " + maGD + ", Han tra: " + hanTraApDung + ")");
        }

        return transRepo->findById(maGD);
    } else {
        // Sach da het tren gia -> dua vao hang doi cho FIFO neu duoc bat
        if (autoEnqueueIfOut) {
            if (transRepo->isReaderInWaitQueue(maDocGia, maSach)) {
                throw BusinessRuleException("Doc gia da nam trong hang doi cho cua cuon sach nay!", "BorrowService");
            }

            YeuCauMuon req(maDocGia, maSach, ngayMuon);
            transRepo->enqueueWaitlist(req);

            if (logger != nullptr) {
                logger->logInfo("BorrowService", "Sach " + maSach + " het tren gia: Da them doc gia " + maDocGia + " vao hang doi cho (FIFO)");
            }
        }
        return nullptr;
    }
}

int BorrowService::returnBook(const string& maGD, const string& ngayTraThucTe) {
    TransactionValidator::validateDate(ngayTraThucTe);

    GiaoDich* gd = transRepo->findById(maGD);
    if (gd == nullptr) {
        throw EntityNotFoundException("Khong tim thay giao dich voi ma: " + maGD, "BorrowService");
    }

    if (gd->getTrangThai() == "DA_TRA") {
        throw BusinessRuleException("Giao dich nay da duoc tra sach truoc do!", "BorrowService");
    }

    int soNgayTre = DateUtils::diffDays(gd->getHanTra(), ngayTraThucTe);
    string loaiLichSu = (soNgayTre > 0) ? "TRA_SACH_TRE" : "TRA_SACH_DUNG_HAN";

    gd->setNgayTraThucTe(ngayTraThucTe);
    gd->setTrangThai("DA_TRA");
    transRepo->saveTransactionsToFile();

    Sach* sach = bookRepo->findById(gd->getMaSach());
    if (sach != nullptr) {
        sach->tangSoLuongHienCo();
        bookRepo->saveToFile();
    }

    string maLog = generateHistoryId();
    LichSuGiaoDich log(maLog, loaiLichSu, gd->getMaSach(), gd->getMaDocGia(), ngayTraThucTe);
    transRepo->pushHistory(log);

    if (logger != nullptr) {
        logger->logInfo("BorrowService", "Tra sach thanh cong: " + maGD + " (Tre: " + to_string(soNgayTre) + " ngay)");
    }

    // Giu nguyen hang doi cho de thu thu xac nhan cap sach thu cong
    if (transRepo->hasWaitingForBook(gd->getMaSach())) {
        if (logger != nullptr) {
            logger->logInfo("BorrowService", "Sach " + gd->getMaSach() + " da ranh tren ke: Cho thu thu xac nhan cap sach cho doc gia trong hang doi");
        }
    }

    return soNgayTre;
}

GiaoDich* BorrowService::approveWaitlistRequest(const string& maDocGia, const string& maSach,
                                                const string& ngayMuon) {
    TransactionValidator::validateDate(ngayMuon);

    NguoiDung* user = readerRepo->findById(maDocGia);
    if (user == nullptr) {
        throw EntityNotFoundException("Khong tim thay doc gia voi ma: " + maDocGia, "BorrowService");
    }
    if (user->layVaiTro() != "READER") {
        throw BusinessRuleException("Chi nguoi dung co vai tro Doc Gia (READER) moi co the muon sach!", "BorrowService");
    }

    Sach* sach = bookRepo->findById(maSach);
    if (sach == nullptr) {
        throw EntityNotFoundException("Khong tim thay sach voi ma: " + maSach, "BorrowService");
    }
    if (sach->getSoLuongHienCo() <= 0) {
        throw BusinessRuleException("Sach " + maSach + " hien chua co san tren ke de xac nhan cho muon!", "BorrowService");
    }

    if (!transRepo->isReaderInWaitQueue(maDocGia, maSach)) {
        throw EntityNotFoundException("Khong tim thay yeu cau dat cho cua doc gia " + maDocGia + " doi voi sach " + maSach, "BorrowService");
    }

    if (transRepo->findActiveTransaction(maDocGia, maSach) != nullptr) {
        throw BusinessRuleException("Doc gia dang muon cuon sach nay va chua tra!", "BorrowService");
    }

    // Lap phieu muon truoc; chi xoa khoi waitQueue khi lap phieu thanh cong
    GiaoDich* gd = borrowBook(maDocGia, maSach, ngayMuon, false);
    if (gd == nullptr) {
        throw BusinessRuleException("Khong the lap phieu muon tu danh sach cho!", "BorrowService");
    }

    YeuCauMuon removedReq;
    transRepo->removeWaitlistRequest(maDocGia, maSach, removedReq);

    if (logger != nullptr) {
        logger->logInfo("BorrowService", "Thu thu xac nhan cap sach tu hang doi: " + maDocGia + " muon " + maSach + " (Ma GD: " + gd->getMaGD() + ", Han tra: " + gd->getHanTra() + ")");
    }

    return gd;
}

const queue<YeuCauMuon>& BorrowService::getWaitQueue() const {
    return transRepo->getWaitQueue();
}

const stack<LichSuGiaoDich>& BorrowService::getHistoryStack() const {
    return transRepo->getHistoryStack();
}

const DoublyLinkedList<GiaoDich>& BorrowService::getAllTransactions() const {
    return transRepo->getTransactionList();
}

GiaoDich* BorrowService::getTransactionById(const string& maGD) const {
    return transRepo->findById(maGD);
}

void BorrowService::getActiveTransactionsByReader(const string& maDocGia, DoublyLinkedList<GiaoDich>& resultList) const {
    resultList.clear();
    Node<GiaoDich>* curr = transRepo->getTransactionList().getHead();
    while (curr != nullptr) {
        if (curr->data.getMaDocGia() == maDocGia && curr->data.getTrangThai() == "DANG_MUON") {
            resultList.insertTail(curr->data);
        }
        curr = curr->next;
    }
}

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

// Duyet cac phieu dang muon cua doc gia, tra cuu Sach* O(1) qua HashTable de so khop tenSach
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
