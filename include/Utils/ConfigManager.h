#ifndef CONFIG_MANAGER_H
#define CONFIG_MANAGER_H

#include <string>

using namespace std;

// Lop ConfigManager quan ly cac tham so cau hinh toan cuc (Meyers' Singleton)
class ConfigManager {
private:
    static const int FIXED_HASH_TABLE_SIZE = 101; // Kich thuoc co dinh cho bang bam HashTable
    static const int FIXED_MIN_YEAR = 1900;       // Nam xuat ban toi thieu co dinh
    static const int FIXED_MAX_YEAR = 2026;       // Nam xuat ban toi da co dinh

    int maxBorrowDays;          // So ngay muon toi da cho mot luot muon (mac dinh 14 ngay)

    // Duong dan den cac file du lieu
    string booksPath;           // Duong dan file books.txt
    string readersPath;         // Duong dan file readers.txt
    string transactionsPath;    // Duong dan file transactions.txt
    string waitlistQueuePath;   // Duong dan file waitlist_queue.txt
    string historyStackPath;    // Duong dan file history_stack.txt
    string systemLogPath;       // Duong dan file system.log
    string configPath;          // Duong dan file config.ini

    // Ham tao private theo dung mau thiet ke Singleton
    ConfigManager();

    // Ham phu tro cat khoang trang o hai dau chuoi
    static string trim(const string& chuoi);

public:
    // Phuong thuc tinh tra ve the hien duy nhat (Meyers' Singleton)
    static ConfigManager& getInstance();

    // Xoa ham tao sao chep va toan tu gan de dam bao tinh duy nhat
    ConfigManager(const ConfigManager&) = delete;
    ConfigManager& operator=(const ConfigManager&) = delete;

    // Doc va luu cau hinh tu file .ini
    void loadFromFile(const string& filePath = "data/config.ini");
    void saveToFile(const string& filePath = "data/config.ini");

    // Cac ham getter va setter cho tham so cau hinh va cac hang so he thong
    int getMaxBorrowDays() const;
    void setMaxBorrowDays(int value);

    int getHashTableSize() const;
    int getMinYear() const;
    int getMaxYear() const;

    // Getter va Setter cho cac duong dan file
    const string& getBooksPath() const;
    void setBooksPath(const string& path);

    const string& getReadersPath() const;
    void setReadersPath(const string& path);

    const string& getTransactionsPath() const;
    void setTransactionsPath(const string& path);

    const string& getWaitlistQueuePath() const;
    void setWaitlistQueuePath(const string& path);

    const string& getHistoryStackPath() const;
    void setHistoryStackPath(const string& path);

    const string& getSystemLogPath() const;
    void setSystemLogPath(const string& path);

    const string& getConfigPath() const;
    void setConfigPath(const string& path);
};

#endif // CONFIG_MANAGER_H
