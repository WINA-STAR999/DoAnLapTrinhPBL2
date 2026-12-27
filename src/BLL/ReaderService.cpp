#include "../../include/BLL/ReaderService.h"

using namespace std;

// Ham phu tro chuyen chuoi ky tu ASCII ve chu thuong de tim kiem khong phan biet hoa thuong
static string toLowerReaderStr(const string& str) {
    string ketQua = "";
    for (int i = 0; i < (int)str.length(); i++) {
        char c = str[i];
        if (c >= 'A' && c <= 'Z') {
            ketQua += (char)(c + 32);
        } else {
            ketQua += c;
        }
    }
    return ketQua;
}

// Ham khoi tao nhan cac phu thuoc qua Dependency Injection
ReaderService::ReaderService(ReaderRepository* rRepo, TransactionRepository* tRepo, ILogger* log)
    : readerRepo(rRepo), transRepo(tRepo), logger(log) {}

// Xac thuc dang nhap trong O(1) nho bang bam HashTable
NguoiDung* ReaderService::authenticate(const string& maND, const string& password) {
    // Tra cuu tai khoan trong bang bam O(1)
    NguoiDung* user = readerRepo->findById(maND);
    if (user == nullptr) {
        throw EntityNotFoundException("Khong tim thay tai khoan voi ma: " + maND, "ReaderService");
    }

    // Kiem tra khop mat khau
    if (!user->kiemTraMatKhau(password)) {
        throw BusinessRuleException("Mat khau dang nhap khong chinh xac!", "ReaderService");
    }

    // Ghi log dang nhap thanh cong
    if (logger != nullptr) {
        logger->logInfo("ReaderService", "Xac thuc dang nhap thanh cong: " + maND + " (" + user->layVaiTro() + ")");
    }

    return user;
}

void ReaderService::addReader(NguoiDung* user) {
    if (user == nullptr) {
        throw ValidationException("Doi tuong nguoi dung khong duoc rong (nullptr)!", "ReaderService");
    }

    // Kiem tra hop le du lieu bang ReaderValidator
    ReaderValidator::validate(*user);

    // Kiem tra trung ma nguoi dung O(1)
    if (readerRepo->findById(user->getMaND()) != nullptr) {
        throw BusinessRuleException("Ma nguoi dung da ton tai trong he thong: " + user->getMaND(), "ReaderService");
    }

    // Them vao repository
    readerRepo->add(user);

    // Ghi nhat ky
    if (logger != nullptr) {
        logger->logInfo("ReaderService", "Them nguoi dung moi thanh cong: " + user->getMaND() + " - " + user->getHoTen());
    }
}

void ReaderService::updateReader(NguoiDung* user) {
    if (user == nullptr) {
        throw ValidationException("Doi tuong nguoi dung khong duoc rong (nullptr)!", "ReaderService");
    }

    // Kiem tra hop le du lieu
    ReaderValidator::validate(*user);

    // Kiem tra ton tai
    if (readerRepo->findById(user->getMaND()) == nullptr) {
        throw EntityNotFoundException("Khong tim thay nguoi dung can cap nhat: " + user->getMaND(), "ReaderService");
    }

    // Cap nhat trong repository
    readerRepo->update(user);

    // Ghi nhat ky
    if (logger != nullptr) {
        logger->logInfo("ReaderService", "Cap nhat nguoi dung thanh cong: " + user->getMaND());
    }
}

void ReaderService::deleteReader(const string& maND, const string& currentAdminId) {
    NguoiDung* user = readerRepo->findById(maND);
    if (user == nullptr) {
        throw EntityNotFoundException("Khong tim thay nguoi dung can xoa: " + maND, "ReaderService");
    }

    // Rang buoc nghiep vu 1: Khong cho phep tu xoa tai khoan dang dang nhap
    if (!currentAdminId.empty() && toLowerReaderStr(maND) == toLowerReaderStr(currentAdminId)) {
        throw BusinessRuleException("Khong the tu xoa tai khoan dang dang nhap!", "ReaderService");
    }

    // Rang buoc nghiep vu 2: Khong cho phep xoa Thu thu cuoi cung cua he thong
    if (user->layVaiTro() == "ADMIN") {
        int soThuThu = 0;
        Node<NguoiDung*>* curr = readerRepo->getUserList().getHead();
        while (curr != nullptr) {
            if (curr->data != nullptr && curr->data->layVaiTro() == "ADMIN") {
                soThuThu++;
            }
            curr = curr->next;
        }
        if (soThuThu <= 1) {
            throw BusinessRuleException("Khong the xoa Thu thu cuoi cung cua he thong!", "ReaderService");
        }
    }

    // Rang buoc nghiep vu 3: Khong cho phep xoa doc gia dang co sach muon chua tra
    if (transRepo != nullptr && transRepo->hasActiveBorrowing(maND)) {
        throw BusinessRuleException("Khong the xoa doc gia dang co giao dich muon sach chua tra!", "ReaderService");
    }

    // Xoa khoi repository
    readerRepo->remove(maND);

    // Ghi log
    if (logger != nullptr) {
        logger->logInfo("ReaderService", "Xoa nguoi dung thanh cong: " + maND);
    }
}

void ReaderService::changePassword(const string& maND, const string& oldPass, const string& newPass) {
    NguoiDung* user = readerRepo->findById(maND);
    if (user == nullptr) {
        throw EntityNotFoundException("Khong tim thay tai khoan voi ma: " + maND, "ReaderService");
    }

    // Kiem tra mat khau cu
    if (!user->kiemTraMatKhau(oldPass)) {
        throw BusinessRuleException("Mat khau cu khong chinh xac!", "ReaderService");
    }

    // Kiem tra mat khau moi
    if (newPass.empty() || newPass.find('|') != string::npos) {
        throw ValidationException("Mat khau moi khong duoc de trong va khong chua ky tu '|'!", "ReaderService");
    }
    if (!isAsciiPrintableText(newPass)) {
        throw ValidationException("Mat khau moi chi duoc su dung ky tu khong dau!", "ReaderService");
    }

    // Dat mat khau moi va dong bo xuong file
    user->setMatKhau(newPass);
    readerRepo->saveToFile();

    // Ghi log
    if (logger != nullptr) {
        logger->logInfo("ReaderService", "Doi mat khau thanh cong cho ma: " + maND);
    }
}

void ReaderService::updateProfile(const string& maND, const string& newName, const string& newPhone) {
    NguoiDung* user = readerRepo->findById(maND);
    if (user == nullptr) {
        throw EntityNotFoundException("Khong tim thay nguoi dung voi ma: " + maND, "ReaderService");
    }

    // Kiem tra hop le ho ten
    if (newName.empty() || newName.find('|') != string::npos) {
        throw ValidationException("Ho ten khong duoc de trong va khong chua ky tu '|'!", "ReaderService");
    }
    if (!isAsciiPrintableText(newName)) {
        throw ValidationException("Ho ten chi duoc su dung tieng Anh hoac tieng Viet khong dau!", "ReaderService");
    }

    // Kiem tra hop le so dien thoai
    if (newPhone.length() != 10 || newPhone[0] != '0') {
        throw ValidationException("So dien thoai phai gom dung 10 chu so va bat dau bang so 0!", "ReaderService");
    }
    for (int i = 0; i < 10; i++) {
        if (newPhone[i] < '0' || newPhone[i] > '9') {
            throw ValidationException("So dien thoai chi duoc chua cac chu so!", "ReaderService");
        }
    }

    // Cap nhat va dong bo xuong file
    user->setHoTen(newName);
    user->setSoDienThoai(newPhone);
    readerRepo->saveToFile();

    // Ghi log
    if (logger != nullptr) {
        logger->logInfo("ReaderService", "Cap nhat ho so ca nhan thanh cong cho ma: " + maND);
    }
}

NguoiDung* ReaderService::getReaderById(const string& maND) const {
    return readerRepo->findById(maND);
}

void ReaderService::searchByIdContains(const string& keyword, DoublyLinkedList<NguoiDung*>& resultList) const {
    resultList.clear();
    string kwLower = toLowerReaderStr(keyword);

    Node<NguoiDung*>* curr = readerRepo->getUserList().getHead();
    while (curr != nullptr) {
        if (curr->data != nullptr) {
            string maLower = toLowerReaderStr(curr->data->getMaND());
            if (maLower.find(kwLower) != string::npos) {
                resultList.insertTail(curr->data);
            }
        }
        curr = curr->next;
    }
}

void ReaderService::searchByName(const string& keyword, DoublyLinkedList<NguoiDung*>& resultList) const {
    resultList.clear();
    string kwLower = toLowerReaderStr(keyword);

    Node<NguoiDung*>* curr = readerRepo->getUserList().getHead();
    while (curr != nullptr) {
        if (curr->data != nullptr) {
            string tenLower = toLowerReaderStr(curr->data->getHoTen());
            if (tenLower.find(kwLower) != string::npos) {
                resultList.insertTail(curr->data);
            }
        }
        curr = curr->next;
    }
}

void ReaderService::searchByPhone(const string& keyword, DoublyLinkedList<NguoiDung*>& resultList) const {
    resultList.clear();
    string kwLower = toLowerReaderStr(keyword);

    Node<NguoiDung*>* curr = readerRepo->getUserList().getHead();
    while (curr != nullptr) {
        if (curr->data != nullptr) {
            string sdtLower = toLowerReaderStr(curr->data->getSoDienThoai());
            if (sdtLower.find(kwLower) != string::npos) {
                resultList.insertTail(curr->data);
            }
        }
        curr = curr->next;
    }
}

const DoublyLinkedList<NguoiDung*>& ReaderService::getAllUsers() const {
    return readerRepo->getUserList();
}
