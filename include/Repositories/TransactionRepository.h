#ifndef TRANSACTION_REPOSITORY_H
#define TRANSACTION_REPOSITORY_H

#include "../DataStructures/DoublyLinkedList.hpp"
#include "../Models/GiaoDich.h"
#include "../Exceptions/LibraryException.h"
#include "../Utils/ConfigManager.h"
#include <string>
#include <queue>
#include <stack>

using namespace std;

// Quan ly ba nguon du lieu giao dich:
// 1. DoublyLinkedList<GiaoDich> (data/transactions.txt)
// 2. queue<YeuCauMuon> (data/waitlist_queue.txt - FIFO)
// 3. stack<LichSuGiaoDich> (data/history_stack.txt - LIFO)
class TransactionRepository {
public:
    TransactionRepository(const string& transPath = "", const string& queuePath = "", const string& histPath = "");
    virtual ~TransactionRepository() = default;

    // === GIAO DICH MUON / TRA (DoublyLinkedList<GiaoDich>) ===
    void add(const GiaoDich& gd);
    void addTransaction(const GiaoDich& gd);

    GiaoDich* findById(const string& maGD);
    GiaoDich* findActiveTransaction(const string& maDocGia, const string& maSach);
    const DoublyLinkedList<GiaoDich>& getTransactionList() const;

    bool isBookBeingBorrowed(const string& maSach) const;
    bool hasActiveBorrowing(const string& maDocGia) const;

    // === HANG DOI CHO (queue<YeuCauMuon>) ===
    void enqueueWaitlist(const YeuCauMuon& req);

    // Xoa yeu cau theo cap (maDocGia, maSach), giu nguyen thu tu FIFO cac yeu cau con lai
    bool removeWaitlistRequest(const string& maDocGia, const string& maSach, YeuCauMuon& outRequest);

    bool hasWaitingForBook(const string& maSach) const;
    const queue<YeuCauMuon>& getWaitQueue() const;
    bool isReaderInWaitQueue(const string& maDocGia, const string& maSach) const;

    // === NGAN XEP LICH SU (stack<LichSuGiaoDich>) ===
    void pushHistory(const LichSuGiaoDich& log);
    const stack<LichSuGiaoDich>& getHistoryStack() const;

    // === FILE I/O ===
    void loadFromFile();

    void loadTransactionsFromFile();
    void saveTransactionsToFile();

    void loadWaitQueueFromFile();
    void saveWaitQueueToFile();

    void loadHistoryStackFromFile();
    void saveHistoryStackToFile();

private:
    DoublyLinkedList<GiaoDich> transactionList;
    queue<YeuCauMuon> waitQueue;
    stack<LichSuGiaoDich> historyStack;

    string transactionsPath;
    string waitlistQueuePath;
    string historyStackPath;
};

#endif // TRANSACTION_REPOSITORY_H
