#ifndef BORROW_SERVICE_H
#define BORROW_SERVICE_H

#include "../Repositories/BookRepository.h"
#include "../Repositories/ReaderRepository.h"
#include "../Repositories/TransactionRepository.h"
#include "../Interfaces/ILogger.h"
#include "../Models/GiaoDich.h"
#include "../Validators/DataValidators.h"
#include "../Exceptions/LibraryException.h"
#include "../Utils/ConfigManager.h"
#include "../Utils/DateUtils.h"
#include <string>

using namespace std;

// Xu ly nghiep vu Muon - Tra sach va Hang doi cho (BLL)
class BorrowService {
public:
    BorrowService(BookRepository* bRepo, ReaderRepository* rRepo,
                  TransactionRepository* tRepo, ILogger* log);
    virtual ~BorrowService() = default;

    BorrowService(const BorrowService&) = delete;
    BorrowService& operator=(const BorrowService&) = delete;

    // Neu sach con: lap phieu DANG_MUON (hanTra = ngayMuon + maxBorrowDays), giam soLuongHienCo, ghi lich su
    // Neu sach het (soLuongHienCo == 0): dua vao waitQueue neu autoEnqueueIfOut = true
    GiaoDich* borrowBook(const string& maDocGia, const string& maSach,
                         const string& ngayMuon, bool autoEnqueueIfOut = true);

    // Cap nhat DA_TRA, tang soLuongHienCo, giu nguyen waitQueue de Thu thu duyet thu cong
    // Tra ve so ngay tre han (0 neu dung han)
    int returnBook(const string& maGD, const string& ngayTraThucTe);

    // Xac nhan cho doc gia trong waitQueue muon sach khi soLuongHienCo > 0
    GiaoDich* approveWaitlistRequest(const string& maDocGia, const string& maSach,
                                     const string& ngayMuon);

    // Truy cap hang doi, lich su va giao dich
    const queue<YeuCauMuon>& getWaitQueue() const;
    const stack<LichSuGiaoDich>& getHistoryStack() const;
    const DoublyLinkedList<GiaoDich>& getAllTransactions() const;
    GiaoDich* getTransactionById(const string& maGD) const;

    // Lay va tim kiem phieu dang muon (DANG_MUON) cua mot doc gia
    void getActiveTransactionsByReader(const string& maDocGia, DoublyLinkedList<GiaoDich>& resultList) const;
    void searchActiveBorrowsByTicketId(const string& maDocGia, const string& keyword,
                                       DoublyLinkedList<GiaoDich>& resultList) const;
    void searchActiveBorrowsByBookId(const string& maDocGia, const string& keyword,
                                     DoublyLinkedList<GiaoDich>& resultList) const;
    void searchActiveBorrowsByBookTitle(const string& maDocGia, const string& keyword,
                                        DoublyLinkedList<GiaoDich>& resultList) const;

private:
    string generateTransactionId() const;
    string generateHistoryId() const;

    BookRepository* bookRepo;
    ReaderRepository* readerRepo;
    TransactionRepository* transRepo;
    ILogger* logger;
};

#endif // BORROW_SERVICE_H
