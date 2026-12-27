#ifndef READER_SERVICE_H
#define READER_SERVICE_H

#include "../Repositories/ReaderRepository.h"
#include "../Repositories/TransactionRepository.h"
#include "../Interfaces/ILogger.h"
#include "../Models/NguoiDung.h"
#include "../Validators/DataValidators.h"
#include "../Exceptions/LibraryException.h"
#include <string>

using namespace std;

// Xu ly logic nghiep vu tai khoan va nguoi dung (ThuThu va DocGia)
class ReaderService {
public:
    ReaderService(ReaderRepository* rRepo, TransactionRepository* tRepo, ILogger* log);
    virtual ~ReaderService() = default;

    ReaderService(const ReaderService&) = delete;
    ReaderService& operator=(const ReaderService&) = delete;

    // Xac thuc dang nhap O(1) qua HashTable
    NguoiDung* authenticate(const string& maND, const string& password);

    // CRUD tai khoan
    void addReader(NguoiDung* user);
    void updateReader(NguoiDung* user);
    void deleteReader(const string& maND, const string& currentAdminId = ""); // Chan tu xoa, xoa Thu thu cuoi cung va doc gia con sach dang muon

    // Ho so ca nhan & mat khau
    void changePassword(const string& maND, const string& oldPass, const string& newPass);
    void updateProfile(const string& maND, const string& newName, const string& newPhone);

    // Tim kiem & truy van
    NguoiDung* getReaderById(const string& maND) const; // O(1) qua HashTable
    void searchByIdContains(const string& keyword, DoublyLinkedList<NguoiDung*>& resultList) const;
    void searchByName(const string& keyword, DoublyLinkedList<NguoiDung*>& resultList) const;
    void searchByPhone(const string& keyword, DoublyLinkedList<NguoiDung*>& resultList) const;
    const DoublyLinkedList<NguoiDung*>& getAllUsers() const;

private:
    ReaderRepository* readerRepo;
    TransactionRepository* transRepo;
    ILogger* logger;
};

#endif // READER_SERVICE_H
