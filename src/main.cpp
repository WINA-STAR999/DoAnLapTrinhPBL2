#ifdef _WIN32
#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <shellapi.h>
#endif

#include "../include/Utils/ConfigManager.h"
#include "../include/Utils/FileLogger.h"
#include "../include/Utils/DateUtils.h"
#include "../include/Repositories/BookRepository.h"
#include "../include/Repositories/ReaderRepository.h"
#include "../include/Repositories/TransactionRepository.h"
#include "../include/Factories/UserFactory.h"
#include "../include/BLL/BookService.h"
#include "../include/BLL/ReaderService.h"
#include "../include/BLL/BorrowService.h"
#include <iostream>
#include <fstream>
#include <string>
#include <cstdlib>

using namespace std;

// Chuyen chuoi ve chu in hoa de ho tro tra cuu ma sach O(1) trong bang bam
static string toUpperAscii(const string& s) {
    string kq = "";
    for (int i = 0; i < (int)s.length(); i++) {
        char c = s[i];
        if (c >= 'a' && c <= 'z') {
            kq += (char)(c - 32);
        } else {
            kq += c;
        }
    }
    return kq;
}

// Ham xu ly cac lenh goi tu Web Bridge (--api) THONG QUA TANG NGHIEP VU BLL
// Moi thao tac deu goi qua BookService, ReaderService, BorrowService
int handleApiCommand(int argc, char* argv[],
                     ConfigManager& config,
                     FileLogger& logger,
                     BookService& bookService,
                     ReaderService& readerService,
                     BorrowService& borrowService) {
    string action = argv[2];

    try {
        // 1. Lay toan bo trang thai he thong qua BookService, ReaderService va BorrowService
        if (action == "state") {
            int sortChoice = 0;
            if (argc >= 4) {
                sortChoice = atoi(argv[3]);
            }
            string keyword = "";
            if (argc >= 5 && string(argv[4]) != "__ALL__") {
                keyword = argv[4];
            }
            string scope = "all";
            if (argc >= 6 && string(argv[5]) != "") {
                scope = argv[5];
            }
            bool reverseOrder = false;
            if (argc >= 7 && (string(argv[6]) == "1" || string(argv[6]) == "reverse")) {
                reverseOrder = true;
            }

            cout << "CONFIG|" << config.getMaxBorrowDays() << "|"
                 << config.getHashTableSize() << "|"
                 << config.getMinYear() << "|"
                 << config.getMaxYear() << "|"
                 << bookService.getUndoCount() << "\n";

            DoublyLinkedList<Sach> topBooks;
            bookService.getTopBorrowedBooks(topBooks, 10);
            Node<Sach>* topNode = topBooks.getHead();
            while (topNode != nullptr) {
                cout << "TOPBOOK|" << topNode->data.serializeToFile() << "\n";
                topNode = topNode->next;
            }

            if (sortChoice >= 1 && sortChoice <= 5) {
                bookService.sortBooks(sortChoice);
            }

            if (keyword != "") {
                if (scope == "id") {
                    // Tim kiem theo Ma sach: uu tien tra cuu chinh xac O(1) qua HashTable, neu go mot phan ma thi tim chuoi con
                    Sach* exactBook = bookService.searchById(toUpperAscii(keyword));
                    if (exactBook != nullptr) {
                        cout << "SEARCH_MODE|HASH_O1\n";
                        cout << "BOOK|" << exactBook->serializeToFile() << "\n";
                    } else {
                        cout << "SEARCH_MODE|LINEAR_ON\n";
                        DoublyLinkedList<Sach> foundList;
                        bookService.searchByIdContains(keyword, foundList);
                        Node<Sach>* bNode = reverseOrder ? foundList.getTail() : foundList.getHead();
                        while (bNode != nullptr) {
                            cout << "BOOK|" << bNode->data.serializeToFile() << "\n";
                            bNode = reverseOrder ? bNode->prev : bNode->next;
                        }
                    }
                } else if (scope == "title") {
                    // Tim kiem rieng theo Ten sach qua BookService::searchByTitle
                    cout << "SEARCH_MODE|LINEAR_ON\n";
                    DoublyLinkedList<Sach> foundList;
                    bookService.searchByTitle(keyword, foundList);
                    Node<Sach>* bNode = reverseOrder ? foundList.getTail() : foundList.getHead();
                    while (bNode != nullptr) {
                        cout << "BOOK|" << bNode->data.serializeToFile() << "\n";
                        bNode = reverseOrder ? bNode->prev : bNode->next;
                    }
                } else if (scope == "author") {
                    // Tim kiem rieng theo Tac gia qua BookService::searchByAuthor
                    cout << "SEARCH_MODE|LINEAR_ON\n";
                    DoublyLinkedList<Sach> foundList;
                    bookService.searchByAuthor(keyword, foundList);
                    Node<Sach>* bNode = reverseOrder ? foundList.getTail() : foundList.getHead();
                    while (bNode != nullptr) {
                        cout << "BOOK|" << bNode->data.serializeToFile() << "\n";
                        bNode = reverseOrder ? bNode->prev : bNode->next;
                    }
                } else {
                    // Tim kiem tong hop
                    Sach* exactBook = bookService.searchById(toUpperAscii(keyword));
                    if (exactBook != nullptr) {
                        cout << "SEARCH_MODE|HASH_O1\n";
                        cout << "BOOK|" << exactBook->serializeToFile() << "\n";
                    } else {
                        cout << "SEARCH_MODE|LINEAR_ON\n";
                        DoublyLinkedList<Sach> foundList;
                        bookService.searchByKeyword(keyword, foundList);
                        Node<Sach>* bNode = reverseOrder ? foundList.getTail() : foundList.getHead();
                        while (bNode != nullptr) {
                            cout << "BOOK|" << bNode->data.serializeToFile() << "\n";
                            bNode = reverseOrder ? bNode->prev : bNode->next;
                        }
                    }
                }
            } else {
                cout << "SEARCH_MODE|ALL\n";
                const DoublyLinkedList<Sach>& allBooks = bookService.getAllBooks();
                Node<Sach>* bNode = reverseOrder ? allBooks.getTail() : allBooks.getHead();
                while (bNode != nullptr) {
                    cout << "BOOK|" << bNode->data.serializeToFile() << "\n";
                    bNode = reverseOrder ? bNode->prev : bNode->next;
                }
            }

            Node<NguoiDung*>* uNode = readerService.getAllUsers().getHead();
            while (uNode != nullptr) {
                if (uNode->data != nullptr) {
                    cout << "USER|" << uNode->data->serializeToFile() << "\n";
                }
                uNode = uNode->next;
            }

            string todayStr = DateUtils::getCurrentDate();
            Node<GiaoDich>* tNode = borrowService.getAllTransactions().getHead();
            while (tNode != nullptr) {
                int soNgayTre = 0;
                if (tNode->data.getTrangThai() == "DANG_MUON") {
                    try {
                        soNgayTre = DateUtils::diffDays(tNode->data.getHanTra(), todayStr);
                    } catch (...) {
                        soNgayTre = 0;
                    }
                }
                cout << "TRANS|" << tNode->data.serializeToFile() << "|" << soNgayTre << "\n";
                tNode = tNode->next;
            }

            queue<YeuCauMuon> qCopy = borrowService.getWaitQueue();
            while (!qCopy.empty()) {
                cout << "QUEUE|" << qCopy.front().serializeToFile() << "\n";
                qCopy.pop();
            }

            stack<LichSuGiaoDich> sCopy = borrowService.getHistoryStack();
            while (!sCopy.empty()) {
                cout << "HISTORY|" << sCopy.top().serializeToFile() << "\n";
                sCopy.pop();
            }

            return 0;
        }

        // 2. Xac thuc dang nhap qua ReaderService::authenticate
        if (action == "login") {
            if (argc < 5) {
                cout << "ERR|Thieu ma nguoi dung hoac mat khau!\n";
                return 1;
            }
            string maND = argv[3];
            string matKhau = argv[4];
            NguoiDung* user = readerService.authenticate(maND, matKhau);
            if (user != nullptr) {
                cout << "OK|" << user->serializeToFile() << "\n";
                return 0;
            }
            cout << "ERR|Thong tin dang nhap khong hop le!\n";
            return 1;
        }

        // 3. Muon sach hoac dua vao hang doi FIFO qua BorrowService::borrowBook
        if (action == "borrow") {
            if (argc < 5) {
                cout << "ERR|Thieu ma doc gia hoac ma sach!\n";
                return 1;
            }
            string maDocGia = toUpperAscii(argv[3]);
            string maSach = toUpperAscii(argv[4]);
            string ngayMuon = DateUtils::getCurrentDate();
            if (argc >= 6 && string(argv[5]) != "") {
                ngayMuon = argv[5];
            }
            string hanTra = "";
            if (argc >= 7 && string(argv[6]) != "") {
                hanTra = argv[6];
            }

            GiaoDich* gd = borrowService.borrowBook(maDocGia, maSach, ngayMuon, hanTra, true);
            if (gd != nullptr) {
                cout << "OK|BORROWED|" << gd->serializeToFile() << "\n";
            } else {
                cout << "OK|QUEUED|" << maDocGia << "|" << maSach << "|" << ngayMuon << "\n";
            }
            return 0;
        }

        // 4. Tra sach qua BorrowService::returnBook
        if (action == "return") {
            if (argc < 4) {
                cout << "ERR|Thieu ma giao dich can tra!\n";
                return 1;
            }
            string maGD = argv[3];
            string ngayTra = DateUtils::getCurrentDate();
            if (argc >= 5 && string(argv[4]) != "") {
                ngayTra = argv[4];
            }

            int soNgayTre = borrowService.returnBook(maGD, ngayTra);
            cout << "OK|RETURNED|" << maGD << "|" << soNgayTre << "\n";
            return 0;
        }

        // 4b. Xac nhan cho doc gia trong danh sach dat cho muon sach khi sach da ranh qua BorrowService::approveWaitlistRequest
        if (action == "approve-waitlist") {
            if (argc < 5) {
                cout << "ERR|Thieu ma doc gia hoac ma sach can xac nhan!\n";
                return 1;
            }
            string maDocGia = toUpperAscii(argv[3]);
            string maSach = toUpperAscii(argv[4]);
            string ngayMuon = DateUtils::getCurrentDate();
            if (argc >= 6 && string(argv[5]) != "") {
                ngayMuon = argv[5];
            }
            string hanTra = "";
            if (argc >= 7 && string(argv[6]) != "") {
                hanTra = argv[6];
            }

            GiaoDich* gd = borrowService.approveWaitlistRequest(maDocGia, maSach, ngayMuon, hanTra);
            cout << "OK|WAITLIST_APPROVED|" << gd->serializeToFile() << "\n";
            return 0;
        }

        // 5. Tra cuu nhanh Ma sach, Ma giao dich hoac Ma nguoi dung O(1) qua BookService, BorrowService, ReaderService
        if (action == "lookup") {
            if (argc < 4) {
                cout << "ERR|Vui long nhap ma can tra cuu!\n";
                return 1;
            }
            string code = toUpperAscii(argv[3]);
            Sach* sach = bookService.searchById(code);
            if (sach != nullptr) {
                cout << "OK|BOOK|" << sach->serializeToFile() << "\n";
                return 0;
            }
            NguoiDung* user = readerService.getReaderById(code);
            if (user != nullptr) {
                cout << "OK|USER|" << user->serializeToFile() << "\n";
                return 0;
            }
            GiaoDich* gd = borrowService.getTransactionById(code);
            if (gd != nullptr) {
                cout << "OK|TRANS|" << gd->serializeToFile() << "\n";
                return 0;
            }
            cout << "ERR|Khong tim thay ma: " << code << "\n";
            return 1;
        }

        // 6. Them sach moi qua BookService::addBook
        if (action == "add-book") {
            if (argc < 11) {
                cout << "ERR|Thieu thong tin sach can them!\n";
                return 1;
            }
            string ma = argv[3];
            string ten = argv[4];
            string tg = argv[5];
            string tl = argv[6];
            int nam = atoi(argv[7]);
            int tongSL = atoi(argv[8]);
            int slHienCo = atoi(argv[9]);
            string vt = argv[10];
            string bia = (argc >= 12) ? argv[11] : "";
            string gay = (argc >= 13) ? argv[12] : "";
            int luotMuon = (argc >= 14) ? atoi(argv[13]) : 0;

            Sach s(ma, ten, tg, tl, nam, tongSL, slHienCo, vt, bia, gay, luotMuon);
            bookService.addBook(s);
            cout << "OK|ADDED|" << s.serializeToFile() << "\n";
            return 0;
        }

        // 7. Cap nhat thong tin sach qua BookService::updateBook
        if (action == "update-book") {
            if (argc < 11) {
                cout << "ERR|Thieu thong tin sach can cap nhat!\n";
                return 1;
            }
            string ma = argv[3];
            string ten = argv[4];
            string tg = argv[5];
            string tl = argv[6];
            int nam = atoi(argv[7]);
            int tongSL = atoi(argv[8]);
            int slHienCo = atoi(argv[9]);
            string vt = argv[10];

            Sach* existing = bookService.searchById(ma);
            string bia = (existing != nullptr) ? existing->getAnhBia() : "";
            string gay = (existing != nullptr) ? existing->getAnhGay() : "";
            int luotMuon = (existing != nullptr) ? existing->getSoLuotMuon() : 0;
            if (argc >= 12 && string(argv[11]) != "") bia = argv[11];
            if (argc >= 13 && string(argv[12]) != "") gay = argv[12];
            if (argc >= 14) luotMuon = atoi(argv[13]);

            Sach s(ma, ten, tg, tl, nam, tongSL, slHienCo, vt, bia, gay, luotMuon);
            bookService.updateBook(s);
            cout << "OK|UPDATED|" << s.serializeToFile() << "\n";
            return 0;
        }

        // 8. Xoa sach qua BookService::deleteBook
        if (action == "delete-book") {
            if (argc < 4) {
                cout << "ERR|Thieu ma sach can xoa!\n";
                return 1;
            }
            string ma = argv[3];
            bookService.deleteBook(ma);
            cout << "OK|DELETED|" << ma << "\n";
            return 0;
        }

        // 9. Hoan tac thao tac kho sach qua BookService::undoLastAction
        if (action == "undo-book") {
            bookService.undoLastAction();
            cout << "OK|UNDONE|" << bookService.getUndoCount() << "\n";
            return 0;
        }

        // 10. Them nguoi dung moi qua UserFactory va ReaderService::addReader
        if (action == "add-reader") {
            if (argc < 8) {
                cout << "ERR|Thieu thong tin nguoi dung!\n";
                return 1;
            }
            string role = argv[3];
            string maND = argv[4];
            string hoTen = argv[5];
            string soDT = argv[6];
            string matKhau = argv[7];
            if (matKhau == "" || matKhau == "__KEEP__") {
                NguoiDung* current = readerService.getReaderById(maND);
                if (current != nullptr) {
                    matKhau = current->getMatKhau();
                } else {
                    matKhau = "pass123";
                }
            }
            string extra = (argc >= 9) ? argv[8] : (role == "ADMIN" ? "Ca Sang" : "");

            NguoiDung* newUser = UserFactory::createUser(role, maND, hoTen, soDT, matKhau, extra);
            try {
                readerService.addReader(newUser);
            } catch (...) {
                delete newUser;
                throw;
            }
            cout << "OK|USER_ADDED|" << newUser->serializeToFile() << "\n";
            return 0;
        }

        // 11. Cap nhat nguoi dung qua ReaderService::updateReader
        if (action == "update-reader") {
            if (argc < 8) {
                cout << "ERR|Thieu thong tin nguoi dung can cap nhat!\n";
                return 1;
            }
            string role = argv[3];
            string maND = argv[4];
            string hoTen = argv[5];
            string soDT = argv[6];
            string matKhau = argv[7];
            if (matKhau == "" || matKhau == "__KEEP__") {
                NguoiDung* current = readerService.getReaderById(maND);
                if (current != nullptr) {
                    matKhau = current->getMatKhau();
                } else {
                    matKhau = "pass123";
                }
            }
            string extra = (argc >= 9) ? argv[8] : (role == "ADMIN" ? "Ca Sang" : "");

            NguoiDung* tempUser = UserFactory::createUser(role, maND, hoTen, soDT, matKhau, extra);
            try {
                readerService.updateReader(tempUser);
            } catch (...) {
                delete tempUser;
                throw;
            }
            delete tempUser;

            NguoiDung* updated = readerService.getReaderById(maND);
            cout << "OK|USER_UPDATED|" << (updated != nullptr ? updated->serializeToFile() : maND) << "\n";
            return 0;
        }

        // 12. Xoa nguoi dung qua ReaderService::deleteReader
        if (action == "delete-reader") {
            if (argc < 4) {
                cout << "ERR|Thieu ma nguoi dung can xoa!\n";
                return 1;
            }
            string maND = argv[3];
            readerService.deleteReader(maND);
            cout << "OK|USER_DELETED|" << maND << "\n";
            return 0;
        }

        // 13. Cap nhat ho so ca nhan qua ReaderService::updateProfile
        if (action == "update-profile") {
            if (argc < 6) {
                cout << "ERR|Thieu thong tin ho so!\n";
                return 1;
            }
            string maND = argv[3];
            string hoTen = argv[4];
            string soDT = argv[5];
            readerService.updateProfile(maND, hoTen, soDT);
            NguoiDung* updated = readerService.getReaderById(maND);
            cout << "OK|PROFILE_UPDATED|" << (updated != nullptr ? updated->serializeToFile() : maND) << "\n";
            return 0;
        }

        // 15. Doi mat khau qua ReaderService::changePassword
        if (action == "change-password") {
            if (argc < 6) {
                cout << "ERR|Thieu mat khau cu hoac mat khau moi!\n";
                return 1;
            }
            string maND = argv[3];
            string oldPass = argv[4];
            string newPass = argv[5];
            readerService.changePassword(maND, oldPass, newPass);
            cout << "OK|PASSWORD_CHANGED|" << maND << "\n";
            return 0;
        }

        // 15. Cap nhat cau hinh qua ConfigManager (4 tham so: MAX_BORROW_DAYS, MIN_YEAR, MAX_YEAR, HASH_TABLE_SIZE)
        if (action == "update-config") {
            if (argc < 6) {
                cout << "ERR|Thieu tham so cau hinh!\n";
                return 1;
            }
            config.setMaxBorrowDays(atoi(argv[3]));
            config.setMinYear(atoi(argv[4]));
            config.setMaxYear(atoi(argv[5]));
            if (argc >= 7) {
                int hSize = atoi(argv[6]);
                if (hSize > 0) {
                    config.setHashTableSize(hSize);
                }
            }
            config.saveToFile("data/config.ini");
            logger.logInfo("ConfigManager", "Cap nhat tham so data/config.ini thanh cong");
            cout << "OK|CONFIG_UPDATED|"
                 << config.getMaxBorrowDays() << "|"
                 << config.getMinYear() << "|"
                 << config.getMaxYear() << "|"
                 << config.getHashTableSize() << "\n";
            return 0;
        }

        // 16. Doc nhat ky he thong qua FileLogger::readRecentLogs
        if (action == "logs") {
            int maxLines = (argc >= 4) ? atoi(argv[3]) : 60;
            string logsText = logger.readRecentLogs(maxLines);
            cout << "OK|LOGS_BEGIN\n" << logsText << "\nLOGS_END\n";
            return 0;
        }

        // 17. Doc file anh bia / anh gay qua BookService::readBookImageBase64 -> BookRepository::readImageFile
        if (action == "get-image") {
            if (argc < 4) {
                cout << "ERR|Thieu duong dan file anh!\n";
                return 1;
            }
            string relPath = argv[3];
            string b64 = "";
            if (!bookService.readBookImageBase64(relPath, b64)) {
                cout << "ERR|Khong the doc file anh: " << relPath << "\n";
                return 1;
            }
            cout << "OK|IMAGE_B64|" << b64 << "\n";
            return 0;
        }

        // 20. Luu file anh bia / anh gay qua BookService::saveBookImage -> BookRepository::saveImageFile
        // Du lieu Base64 cua anh duoc doc tu luong nhap chuan (stdin) de ho tro file dung luong lon
        if (action == "save-book-image") {
            if (argc < 5) {
                cout << "ERR|Thieu loai anh hoac ten file anh!\n";
                return 1;
            }
            string loaiAnh = argv[3];
            string tenFile = argv[4];
            string base64Data = "";
            string dong;
            while (getline(cin, dong)) {
                base64Data += dong;
            }
            string savedPath = bookService.saveBookImage(loaiAnh, tenFile, base64Data);
            cout << "OK|IMAGE_SAVED|" << savedPath << "\n";
            return 0;
        }

        // 19. Tra cuu tai khoan theo tieu chi (id, name, phone) qua ReaderService
        if (action == "search-readers") {
            string scope = "id";
            if (argc >= 4 && string(argv[3]) != "") {
                scope = argv[3];
            }
            string keyword = "";
            if (argc >= 5 && string(argv[4]) != "__ALL__") {
                keyword = argv[4];
            }

            if (keyword == "") {
                cout << "SEARCH_MODE|ALL\n";
                const DoublyLinkedList<NguoiDung*>& allUsers = readerService.getAllUsers();
                Node<NguoiDung*>* uNode = allUsers.getHead();
                while (uNode != nullptr) {
                    if (uNode->data != nullptr) {
                        cout << "USER|" << uNode->data->serializeToFile() << "\n";
                    }
                    uNode = uNode->next;
                }
                return 0;
            }

            if (scope == "id") {
                // Uu tien tra cuu chinh xac O(1) qua HashTable; neu khong khop hoan toan thi tim chuoi con O(n)
                NguoiDung* exactUser = readerService.getReaderById(toUpperAscii(keyword));
                if (exactUser != nullptr) {
                    cout << "SEARCH_MODE|HASH_O1\n";
                    cout << "USER|" << exactUser->serializeToFile() << "\n";
                } else {
                    cout << "SEARCH_MODE|LINEAR_ON\n";
                    DoublyLinkedList<NguoiDung*> foundList;
                    readerService.searchByIdContains(keyword, foundList);
                    Node<NguoiDung*>* uNode = foundList.getHead();
                    while (uNode != nullptr) {
                        if (uNode->data != nullptr) {
                            cout << "USER|" << uNode->data->serializeToFile() << "\n";
                        }
                        uNode = uNode->next;
                    }
                }
                return 0;
            }

            if (scope == "name") {
                cout << "SEARCH_MODE|LINEAR_ON\n";
                DoublyLinkedList<NguoiDung*> foundList;
                readerService.searchByName(keyword, foundList);
                Node<NguoiDung*>* uNode = foundList.getHead();
                while (uNode != nullptr) {
                    if (uNode->data != nullptr) {
                        cout << "USER|" << uNode->data->serializeToFile() << "\n";
                    }
                    uNode = uNode->next;
                }
                return 0;
            }

            if (scope == "phone") {
                cout << "SEARCH_MODE|LINEAR_ON\n";
                DoublyLinkedList<NguoiDung*> foundList;
                readerService.searchByPhone(keyword, foundList);
                Node<NguoiDung*>* uNode = foundList.getHead();
                while (uNode != nullptr) {
                    if (uNode->data != nullptr) {
                        cout << "USER|" << uNode->data->serializeToFile() << "\n";
                    }
                    uNode = uNode->next;
                }
                return 0;
            }

            cout << "ERR|Hinh thuc tra cuu khong hop le: " << scope << "\n";
            return 1;
        }

        // 20. Tim kiem phieu sach dang muon cua doc gia theo tieu chi (ticket, bookId, bookTitle) qua BorrowService
        if (action == "search-reader-borrows") {
            if (argc < 4 || string(argv[3]) == "") {
                cout << "ERR|Thieu ma doc gia can tra cuu!\n";
                return 1;
            }
            string maDocGia = toUpperAscii(argv[3]);
            string scope = "ticket";
            if (argc >= 5 && string(argv[4]) != "") {
                scope = argv[4];
            }
            string keyword = "";
            if (argc >= 6 && string(argv[5]) != "__ALL__") {
                keyword = argv[5];
            }

            DoublyLinkedList<GiaoDich> foundList;
            string searchMode = "LINEAR_ON";

            if (keyword == "") {
                searchMode = "ALL";
                borrowService.getActiveTransactionsByReader(maDocGia, foundList);
            } else if (scope == "ticket") {
                borrowService.searchActiveBorrowsByTicketId(maDocGia, keyword, foundList);
            } else if (scope == "bookId") {
                borrowService.searchActiveBorrowsByBookId(maDocGia, keyword, foundList);
            } else if (scope == "bookTitle") {
                borrowService.searchActiveBorrowsByBookTitle(maDocGia, keyword, foundList);
            } else {
                cout << "ERR|Hinh thuc tim kiem khong hop le: " << scope << "\n";
                return 1;
            }

            cout << "SEARCH_MODE|" << searchMode << "\n";
            string todayStr = DateUtils::getCurrentDate();
            Node<GiaoDich>* tNode = foundList.getHead();
            while (tNode != nullptr) {
                int soNgayTre = 0;
                if (tNode->data.getTrangThai() == "DANG_MUON") {
                    try {
                        soNgayTre = DateUtils::diffDays(tNode->data.getHanTra(), todayStr);
                    } catch (...) {
                        soNgayTre = 0;
                    }
                }
                cout << "TRANS|" << tNode->data.serializeToFile() << "|" << soNgayTre << "\n";
                tNode = tNode->next;
            }
            return 0;
        }

        cout << "ERR|Lenh API khong hop le: " << action << "\n";
        return 1;
    } catch (const LibraryException& e) {
        cout << "ERR|" << e.getErrorMessage() << "\n";
        logger.logError("BLL", e.what());
        return 1;
    } catch (const exception& e) {
        cout << "ERR|" << e.what() << "\n";
        return 1;
    }
}

// Diem vao chinh cua he thong Quan ly Thu vien PBL 2
int main(int argc, char* argv[]) {
#ifdef _WIN32
    // Thiet lap ma hoa UTF-8 cho luong nhap/xuat tren Windows
    SetConsoleOutputCP(CP_UTF8);
    SetConsoleCP(CP_UTF8);

    // Lay tham so dong lenh o dang Unicode (UTF-16) roi chuyen sang UTF-8
    // de giu nguyen ky tu tieng Viet co dau khi duoc goi tu giao dien Web
    int wArgc = 0;
    LPWSTR* wArgv = CommandLineToArgvW(GetCommandLineW(), &wArgc);
    char** utf8Argv = nullptr;
    int utf8Argc = 0;
    if (wArgv != nullptr && wArgc > 0) {
        utf8Argv = new char*[wArgc];
        utf8Argc = wArgc;
        for (int i = 0; i < wArgc; i++) {
            int needed = WideCharToMultiByte(CP_UTF8, 0, wArgv[i], -1, nullptr, 0, nullptr, nullptr);
            if (needed > 0) {
                utf8Argv[i] = new char[needed];
                WideCharToMultiByte(CP_UTF8, 0, wArgv[i], -1, utf8Argv[i], needed, nullptr, nullptr);
            } else {
                utf8Argv[i] = new char[1];
                utf8Argv[i][0] = '\0';
            }
        }
        argc = utf8Argc;
        argv = utf8Argv;
        LocalFree(wArgv);
    }
#endif

    int exitCode = 0;
    ConfigManager& config = ConfigManager::getInstance();
    try {
        config.loadFromFile("data/config.ini");
    } catch (...) {}

    FileLogger& logger = FileLogger::getInstance();

    try {
        BookRepository bookRepo(config.getBooksPath());
        ReaderRepository readerRepo(config.getReadersPath());
        TransactionRepository transRepo(config.getTransactionsPath(), 
                                        config.getWaitlistQueuePath(), 
                                        config.getHistoryStackPath());

        BookService bookService(&bookRepo, &logger, &transRepo);
        ReaderService readerService(&readerRepo, &transRepo, &logger);
        BorrowService borrowService(&bookRepo, &readerRepo, &transRepo, &logger);

        if (argc >= 3 && string(argv[1]) == "--api") {
            exitCode = handleApiCommand(argc, argv, config, logger,
                                        bookService, readerService, borrowService);
        } else {
            cout << "LibraryManagement_PBL2 BLL Backend (su dung qua giao dien Web React + Vite tai frontend/).\n";
            cout << "Vi du kiem tra nhanh: LibraryManagement.exe --api state 0\n";
        }
    } catch (const LibraryException& e) {
        cerr << "\n[!] LOI KHOI TAO HE THONG: " << e.what() << "\n";
        logger.logError("System", string("Fatal initialization error: ") + e.what());
        exitCode = 1;
    } catch (const exception& e) {
        cerr << "\n[!] LOI CHUA DU LIEU HE THONG: " << e.what() << "\n";
        logger.logError("System", string("Fatal runtime exception: ") + e.what());
        exitCode = 1;
    }

#ifdef _WIN32
    // Giai phong bo nho mang tham so UTF-8 da cap phat dong
    if (utf8Argv != nullptr) {
        for (int i = 0; i < utf8Argc; i++) {
            delete[] utf8Argv[i];
        }
        delete[] utf8Argv;
    }
#endif

    return exitCode;
}
