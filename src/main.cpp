#include "../include/Utils/ConfigManager.h"
#include "../include/Utils/FileLogger.h"
#include "../include/Utils/DateUtils.h"
#include "../include/Repositories/BookRepository.h"
#include "../include/Repositories/ReaderRepository.h"
#include "../include/Repositories/TransactionRepository.h"
#include "../include/Strategies/StandardFineStrategy.h"
#include "../include/Factories/UserFactory.h"
#include "../include/BLL/BookService.h"
#include "../include/BLL/ReaderService.h"
#include "../include/BLL/BorrowService.h"
#include "../include/UI/AppInterface.h"
#include <iostream>
#include <string>
#include <cstdlib>

using namespace std;

// Ham xu ly cac lenh goi tu Web Bridge (--api) de thuc thi truc tiep tren CTDL C++
int handleApiCommand(int argc, char* argv[],
                     ConfigManager& config,
                     FileLogger& logger,
                     TransactionRepository& transRepo,
                     BookService& bookService,
                     ReaderService& readerService,
                     BorrowService& borrowService) {
    string action = argv[2];

    try {
        // 1. Lay toan bo trang thai he thong (co ho tro MergeSort va Tim kiem O(1)/O(n))
        if (action == "state") {
            int sortChoice = 0;
            if (argc >= 4) {
                sortChoice = atoi(argv[3]);
            }
            string keyword = "";
            if (argc >= 5) {
                keyword = argv[4];
            }

            // In thong so cau hinh tu ConfigManager
            cout << "CONFIG|" << config.getFinePerDay() << "|"
                 << config.getMaxBorrowDays() << "|"
                 << config.getHashTableSize() << "|"
                 << config.getMinYear() << "|"
                 << config.getMaxYear() << "\n";

            // Lay danh sach Top 10 sach muon nhieu nhat bang MergeSort tren DoublyLinkedList tam
            DoublyLinkedList<Sach> topBooks;
            bookService.getTopBorrowedBooks(topBooks, 10);
            Node<Sach>* topNode = topBooks.getHead();
            while (topNode != nullptr) {
                cout << "TOPBOOK|" << topNode->data.serializeToFile() << "\n";
                topNode = topNode->next;
            }

            // Neu nguoi dung chon chien luoc sap xep (1..5) thi goi MergeSort in-place
            if (sortChoice >= 1 && sortChoice <= 5) {
                bookService.sortBooks(sortChoice);
            }

            // Kiem tra tim kiem theo ma sach O(1) qua HashTable hoac tu khoa O(n)
            if (keyword != "") {
                Sach* exactBook = bookService.searchById(keyword);
                if (exactBook != nullptr) {
                    cout << "SEARCH_MODE|HASH_O1\n";
                    cout << "BOOK|" << exactBook->serializeToFile() << "\n";
                } else {
                    cout << "SEARCH_MODE|LINEAR_ON\n";
                    DoublyLinkedList<Sach> foundList;
                    bookService.searchByKeyword(keyword, foundList);
                    Node<Sach>* bNode = foundList.getHead();
                    while (bNode != nullptr) {
                        cout << "BOOK|" << bNode->data.serializeToFile() << "\n";
                        bNode = bNode->next;
                    }
                }
            } else {
                cout << "SEARCH_MODE|ALL\n";
                Node<Sach>* bNode = bookService.getAllBooks().getHead();
                while (bNode != nullptr) {
                    cout << "BOOK|" << bNode->data.serializeToFile() << "\n";
                    bNode = bNode->next;
                }
            }

            // In danh sach nguoi dung (ThuThu va DocGia)
            Node<NguoiDung*>* uNode = readerService.getAllUsers().getHead();
            while (uNode != nullptr) {
                if (uNode->data != nullptr) {
                    cout << "USER|" << uNode->data->serializeToFile() << "\n";
                }
                uNode = uNode->next;
            }

            // In danh sach giao dich muon tra
            Node<GiaoDich>* tNode = transRepo.getTransactionList().getHead();
            while (tNode != nullptr) {
                cout << "TRANS|" << tNode->data.serializeToFile() << "\n";
                tNode = tNode->next;
            }

            // In hang doi cho FIFO (std::queue<YeuCauMuon>)
            queue<YeuCauMuon> qCopy = transRepo.getWaitQueue();
            while (!qCopy.empty()) {
                cout << "QUEUE|" << qCopy.front().serializeToFile() << "\n";
                qCopy.pop();
            }

            // In ngan xep lich su LIFO (std::stack<LichSuGiaoDich>)
            stack<LichSuGiaoDich> sCopy = transRepo.getHistoryStack();
            while (!sCopy.empty()) {
                cout << "HISTORY|" << sCopy.top().serializeToFile() << "\n";
                sCopy.pop();
            }

            return 0;
        }

        // 2. Xac thuc dang nhap O(1) qua HashTable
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

        // 3. Muon sach hoac tu dong dua vao hang doi FIFO neu het sach
        if (action == "borrow") {
            if (argc < 5) {
                cout << "ERR|Thieu ma doc gia hoac ma sach!\n";
                return 1;
            }
            string maDocGia = argv[3];
            string maSach = argv[4];
            string ngayMuon = DateUtils::getCurrentDate();
            if (argc >= 6 && string(argv[5]) != "") {
                ngayMuon = argv[5];
            }

            GiaoDich* gd = borrowService.borrowBook(maDocGia, maSach, ngayMuon, true);
            if (gd != nullptr) {
                cout << "OK|BORROWED|" << gd->serializeToFile() << "\n";
            } else {
                cout << "OK|QUEUED|" << maDocGia << "|" << maSach << "|" << ngayMuon << "\n";
            }
            return 0;
        }

        // 4. Tra sach, tinh tien phat va tu dong cap sach cho nguoi dau hang doi FIFO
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

            double tienPhat = borrowService.returnBook(maGD, ngayTra);
            cout << "OK|RETURNED|" << maGD << "|" << tienPhat << "\n";
            return 0;
        }

        // 5. Tra cuu nhanh Ma sach (BKxxx) hoac Ma giao dich (GDxxx) o Footer Section 4
        if (action == "lookup") {
            if (argc < 4) {
                cout << "ERR|Vui long nhap ma sach (BKxxx) hoac ma giao dich (GDxxx)!\n";
                return 1;
            }
            string code = argv[3];
            Sach* sach = bookService.searchById(code);
            if (sach != nullptr) {
                cout << "OK|BOOK|" << sach->serializeToFile() << "\n";
                return 0;
            }
            GiaoDich* gd = transRepo.findById(code);
            if (gd != nullptr) {
                cout << "OK|TRANS|" << gd->serializeToFile() << "\n";
                return 0;
            }
            cout << "ERR|Khong tim thay ma sach hoac ma giao dich: " << code << "\n";
            return 1;
        }

        // 6. Them sach moi (ADMIN)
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

        // 7. Cap nhat thong tin sach (ADMIN)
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

        // 8. Xoa sach (ADMIN - kiem tra rang buoc soLuongHienCo == tongSoLuong)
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

        cout << "ERR|Lenh API khong hop le: " << action << "\n";
        return 1;
    } catch (const LibraryException& e) {
        cout << "ERR|" << e.getErrorMessage() << "\n";
        logger.logError("API", e.what());
        return 1;
    } catch (const exception& e) {
        cout << "ERR|" << e.what() << "\n";
        return 1;
    }
}

// Diem vao chinh cua he thong Quan ly Thu vien PBL 2
int main(int argc, char* argv[]) {
    // 1. Khoi tao tham so cau hinh tu file data/config.ini
    ConfigManager& config = ConfigManager::getInstance();
    try {
        config.loadFromFile("data/config.ini");
    } catch (...) {
        // Neu file chua ton tai thi he thong tu dong ap dung gia tri mac dinh
    }

    // 2. Khoi tao he thong ghi log FileLogger
    FileLogger& logger = FileLogger::getInstance();

    try {
        // 3. Khoi tao cac kho du lieu (Repositories)
        BookRepository bookRepo(config.getBooksPath());
        ReaderRepository readerRepo(config.getReadersPath());
        TransactionRepository transRepo(config.getTransactionsPath(), 
                                        config.getWaitlistQueuePath(), 
                                        config.getHistoryStackPath());

        // 4. Khoi tao chien luoc tinh tien phat Strategy
        StandardFineStrategy fineStrategy;

        // 5. Khoi tao cac dich vu nghiep vu BLL thong qua Constructor Dependency Injection
        BookService bookService(&bookRepo, &logger, &transRepo);
        ReaderService readerService(&readerRepo, &transRepo, &logger);
        BorrowService borrowService(&bookRepo, &readerRepo, &transRepo, &fineStrategy, &logger);

        // Neu chuong trinh duoc goi voi tham so --api tu Web Bridge
        if (argc >= 3 && string(argv[1]) == "--api") {
            return handleApiCommand(argc, argv, config, logger,
                                    transRepo, bookService, readerService, borrowService);
        }

        // 6. Khoi tao va khoi chay giao dien Console UI AppInterface mac dinh
        logger.logInfo("System", "Bootstrapped Library Management System PBL 2");
        AppInterface app(&bookService, &readerService, &borrowService, 
                         &bookRepo, &readerRepo, &transRepo);
        app.run();

        logger.logInfo("System", "Shutdown Library Management System PBL 2 cleanly");
    } catch (const LibraryException& e) {
        cerr << "\n[!] LOI KHOI TAO HE THONG: " << e.what() << "\n";
        logger.logError("System", string("Fatal initialization error: ") + e.what());
        return 1;
    } catch (const exception& e) {
        cerr << "\n[!] LOI CHUA DU LIEU HE THONG: " << e.what() << "\n";
        logger.logError("System", string("Fatal runtime exception: ") + e.what());
        return 1;
    }

    return 0;
}
