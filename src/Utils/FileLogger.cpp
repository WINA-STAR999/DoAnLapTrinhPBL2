#include "../../include/Utils/FileLogger.h"
#include "../../include/Utils/ConfigManager.h"
#include "../../include/Utils/DateUtils.h"
#include <fstream>

using namespace std;

// Khoi tao duong dan file nhat ky lay tu ConfigManager
FileLogger::FileLogger() {
    string path = ConfigManager::getInstance().getSystemLogPath();
    if (path.empty()) {
        logFilePath = "data/system.log";
    } else {
        logFilePath = path;
    }
}

// Tra ve the hien duy nhat cua FileLogger
FileLogger& FileLogger::getInstance() {
    static FileLogger instance;
    return instance;
}

// Ghi mot dong nhat ky vao cuoi file (che do append)
void FileLogger::writeLog(const string& level, const string& module, const string& message) {
    ofstream file(logFilePath, ios::app);
    if (file.is_open()) {
        file << "[" << DateUtils::getCurrentTimestamp() << "] [" << level << "] [" << module << "] " << message << "\n";
        file.flush();
        file.close();
    }
}

void FileLogger::logInfo(const string& module, const string& message) {
    writeLog("INFO", module, message);
}

void FileLogger::logError(const string& module, const string& message) {
    writeLog("ERROR", module, message);
}

const string& FileLogger::getLogFilePath() const {
    return logFilePath;
}

void FileLogger::setLogFilePath(const string& path) {
    logFilePath = path;
}
