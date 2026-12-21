#ifndef BOOK_SERVICE_H
#define BOOK_SERVICE_H

#include "../Repositories/BookRepository.h"
#include "../Repositories/TransactionRepository.h"
#include "../Interfaces/ILogger.h"
#include "../Models/Sach.h"
#include "../Models/GiaoDich.h"
#include "../Strategies/BookSortStrategies.h"
#include "../Validators/DataValidators.h"
#include "../Exceptions/LibraryException.h"
#include "../Utils/DateUtils.h"
#include <string>
#include <stack>

using namespace std;

// Xu ly logic nghiep vu kho sach (CRUD, Undo Stack, tim kiem, sap xep va anh sach)
class BookService {
public:
    BookService(BookRepository* bRepo, ILogger* log, TransactionRepository* tRepo = nullptr);
    virtual ~BookService() = default;

    BookService(const BookService&) = delete;
    BookService& operator=(const BookService&) = delete;

    // CRUD & Undo
    void addBook(const Sach& s);
    void updateBook(const Sach& s);
    void deleteBook(const string& maSach); // Khong cho xoa sach dang co doc gia muon
    void undoLastAction();

    // Tim kiem & sap xep
    Sach* searchById(const string& maSach) const; // O(1) qua HashTable
    void searchByTitle(const string& keyword, DoublyLinkedList<Sach>& resultList) const;
    void searchByAuthor(const string& keyword, DoublyLinkedList<Sach>& resultList) const;
    void searchByIdContains(const string& keyword, DoublyLinkedList<Sach>& resultList) const;
    void sortBooks(int strategyChoice);

    // Truy van
    const DoublyLinkedList<Sach>& getAllBooks() const;
    int getUndoCount() const;
    // Khong lam thay doi thu tu danh sach sach goc trong BookRepository
    void getTopBorrowedBooks(DoublyLinkedList<Sach>& resultList, int limit = 10) const;

    // Luu va doc anh bia / anh gay (Base64)
    string saveBookImage(const string& loaiAnh, const string& tenFileGoc, const string& duLieuBase64);
    bool readBookImageBase64(const string& duongDanFile, string& outBase64) const;

private:
    string generateHistoryId() const;

    BookRepository* bookRepo;
    ILogger* logger;
    TransactionRepository* transRepo; // Tuy chon, phuc vu ghi lich su he thong
    stack<ActionLog> undoStack;
};

#endif // BOOK_SERVICE_H
