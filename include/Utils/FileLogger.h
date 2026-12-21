#ifndef FILE_LOGGER_H
#define FILE_LOGGER_H

#include "../Interfaces/ILogger.h"
#include <string>

using namespace std;

// Lop FileLogger ghi nhat ky he thong ra file system.log (Meyers' Singleton)
class FileLogger : public ILogger {
public:
    static FileLogger& getInstance();

    FileLogger(const FileLogger&) = delete;
    FileLogger& operator=(const FileLogger&) = delete;

    void logInfo(const string& module, const string& message) override;
    void logError(const string& module, const string& message) override;

    const string& getLogFilePath() const;
    void setLogFilePath(const string& path);

private:
    FileLogger();

    void writeLog(const string& level, const string& module, const string& message);

    string logFilePath; // Mac dinh data/system.log
};

#endif // FILE_LOGGER_H
