#ifndef CONFIG_MANAGER_H
#define CONFIG_MANAGER_H

#include <string>

using namespace std;

// Lop ConfigManager quan ly cac tham so cau hinh toan cuc (Meyers' Singleton)
class ConfigManager {
public:
    static ConfigManager& getInstance();

    ConfigManager(const ConfigManager&) = delete;
    ConfigManager& operator=(const ConfigManager&) = delete;

    void loadFromFile(const string& filePath = "data/config.ini");
    void saveToFile(const string& filePath = "data/config.ini");

    int getMaxBorrowDays() const;
    void setMaxBorrowDays(int value);

    int getHashTableSize() const;
    int getMinYear() const;
    int getMaxYear() const;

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

private:
    ConfigManager();

    static string trim(const string& chuoi);

    static const int FIXED_HASH_TABLE_SIZE = 101;
    static const int FIXED_MIN_YEAR = 1900;
    static const int FIXED_MAX_YEAR = 2026;

    int maxBorrowDays;

    string booksPath;
    string readersPath;
    string transactionsPath;
    string waitlistQueuePath;
    string historyStackPath;
    string systemLogPath;
    string configPath;
};

#endif // CONFIG_MANAGER_H
