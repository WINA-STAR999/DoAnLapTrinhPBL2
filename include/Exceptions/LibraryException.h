#ifndef LIBRARY_EXCEPTION_H
#define LIBRARY_EXCEPTION_H

#include "../Utils/DateUtils.h"
#include <exception>
#include <string>

using namespace std;

// Lop cha LibraryException quan ly cac loi trong he thong thu vien
class LibraryException : public exception {
public:
    LibraryException(int code, const string& message, const string& module = "General")
        : errorCode(code), errorMessage(message), moduleName(module) {
        timestamp = DateUtils::getCurrentTimestamp();
        formattedMessage = "[" + timestamp + "] [ERROR " + to_string(errorCode) + "] [" + moduleName + "] " + errorMessage;
    }

    virtual ~LibraryException() noexcept override = default;

    const char* what() const noexcept override {
        return formattedMessage.c_str();
    }

    const string& getErrorMessage() const noexcept {
        return errorMessage;
    }

protected:
    int errorCode;              // Ma loi (100, 200, 300, 400)
    string errorMessage;
    string moduleName;          // Module phat sinh loi (BLL, Repository, Validator...)
    string timestamp;           // Dinh dang YYYY-MM-DD HH:MM:SS
    string formattedMessage;    // Chuoi day du tra ve trong what()
};

// ValidationException (Ma 100): Du lieu dau vao sai dinh dang
class ValidationException : public LibraryException {
public:
    explicit ValidationException(const string& message, const string& module = "Validator")
        : LibraryException(100, message, module) {}
};

// EntityNotFoundException (Ma 200): Khong tim thay ban ghi trong bang bam hoac danh sach
class EntityNotFoundException : public LibraryException {
public:
    explicit EntityNotFoundException(const string& message, const string& module = "Repository")
        : LibraryException(200, message, module) {}
};

// BusinessRuleException (Ma 300): Vi pham quy tac nghiep vu (trung khoa, xoa sach dang muon...)
class BusinessRuleException : public LibraryException {
public:
    explicit BusinessRuleException(const string& message, const string& module = "BLL")
        : LibraryException(300, message, module) {}
};

// FileIOException (Ma 400): Loi doc hoac ghi file (.txt, .ini, .log, anh)
class FileIOException : public LibraryException {
public:
    explicit FileIOException(const string& message, const string& module = "FileIO")
        : LibraryException(400, message, module) {}
};

#endif // LIBRARY_EXCEPTION_H
