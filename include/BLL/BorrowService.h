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

// Lop BorrowService xu ly toan bo nghiep vu Muon - Tra sach va Hang doi cho (BLL)
// Ket noi giua BookRepository, ReaderRepository va TransactionRepository
class BorrowService {
private:
    BookRepository* bookRepo;               // Kho sach (Constructor Injection)
    ReaderRepository* readerRepo;           // Kho doc gia (Constructor Injection)
    TransactionRepository* transRepo;       // Kho giao dich, hang doi va lich su (Constructor Injection)
    ILogger* logger;                        // Dich vu ghi nhat ky he thong (DIP)

    // Ham phu tro tu dong sinh ma giao dich tiep theo (GD001, GD002...)
    string generateTransactionId() const;

    // Ham phu tro tu dong sinh ma nhat ky tiep theo (LG101, LG102...)
    string generateHistoryId() const;

public:
    // Ham tao ap dung Constructor Dependency Injection
    BorrowService(BookRepository* bRepo, ReaderRepository* rRepo,
                  TransactionRepository* tRepo, ILogger* log);

    // Ham huy mac dinh
    virtual ~BorrowService() = default;

    // Cam sao chep service
    BorrowService(const BorrowService&) = delete;
    BorrowService& operator=(const BorrowService&) = delete;

    // 1. Muon sach:
    // - Neu sach con: lap phieu muon DANG_MUON (tu tinh hanTra = ngayMuon + maxBorrowDays neu hanTra rong), giam soLuongHienCo, ghi nhan LichSuGiaoDich
    // - Neu sach het tren gia (soLuongHienCo == 0): tu dong dua vao hang doi waitQueue neu autoEnqueueIfOut = true
    GiaoDich* borrowBook(const string& maDocGia, const string& maSach,
                         const string& ngayMuon, const string& hanTra = "",
                         bool autoEnqueueIfOut = true);

    // 2. Tra sach:
    // - Tinh so ngay qua han qua DateUtils::diffDays
    // - Cap nhat trang thai DA_TRA va tang soLuongHienCo cua Sach
    // - Giu nguyen hang doi cho de Thu thu kiem tra va bam nut xac nhan cho muon khi sach da ranh
    // - Tra ve so ngay tre han (0 neu dung han)
    int returnBook(const string& maGD, const string& ngayTraThucTe);

    // 2b. Xac nhan cho doc gia trong danh sach dat cho muon sach khi sach da ranh (soLuongHienCo > 0):
    // - Kiem tra doc gia co trong waitQueue va sach dang con tren ke
    // - Lap phieu muon DANG_MUON (neu khong truyen hanTra thi tinh mac dinh = ngayMuon + maxBorrowDays)
    // - Xoa yeu cau khoi waitQueue va luu dong bo xuong file
    GiaoDich* approveWaitlistRequest(const string& maDocGia, const string& maSach,
                                     const string& ngayMuon, const string& hanTra = "");

    // 3. Lay danh sach tat ca cac giao dich dang muon (chua tra)
    void getActiveTransactions(DoublyLinkedList<GiaoDich>& resultList) const;

    // 4. Lay danh sach giao dich cua mot doc gia cu the
    void getTransactionsByReader(const string& maDocGia, DoublyLinkedList<GiaoDich>& resultList) const;

    // 5. Lay lich su giao dich ca nhan cua mot doc gia tu historyStack
    void getHistoryByReader(const string& maDocGia, DoublyLinkedList<LichSuGiaoDich>& resultList) const;

    // 6. Truy cap hang doi cho
    queue<YeuCauMuon>& getWaitQueue();
    const queue<YeuCauMuon>& getWaitQueue() const;

    // 7. Truy cap ngan xep lich su
    stack<LichSuGiaoDich>& getHistoryStack();
    const stack<LichSuGiaoDich>& getHistoryStack() const;

    // 8. Lay toan bo danh sach giao dich va tim giao dich theo ma qua tang BLL
    const DoublyLinkedList<GiaoDich>& getAllTransactions() const;
    GiaoDich* getTransactionById(const string& maGD) const;

    // 9. Lay danh sach sach dang muon (DANG_MUON) cua mot doc gia cu the
    void getActiveTransactionsByReader(const string& maDocGia, DoublyLinkedList<GiaoDich>& resultList) const;

    // 10. Tim kiem sach dang muon cua mot doc gia theo 3 hinh thuc (duyet tuyen tinh O(n))
    // 10a. Tim theo Ma phieu (maGD)
    void searchActiveBorrowsByTicketId(const string& maDocGia, const string& keyword,
                                       DoublyLinkedList<GiaoDich>& resultList) const;
    // 10b. Tim theo Ma sach (maSach)
    void searchActiveBorrowsByBookId(const string& maDocGia, const string& keyword,
                                     DoublyLinkedList<GiaoDich>& resultList) const;
    // 10c. Tim theo Ten sach (tra cuu tenSach tu BookRepository O(1) qua HashTable)
    void searchActiveBorrowsByBookTitle(const string& maDocGia, const string& keyword,
                                        DoublyLinkedList<GiaoDich>& resultList) const;
};

#endif // BORROW_SERVICE_H
