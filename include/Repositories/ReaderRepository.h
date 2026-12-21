#ifndef READER_REPOSITORY_H
#define READER_REPOSITORY_H

#include "../Interfaces/IRepository.h"
#include "../DataStructures/DoublyLinkedList.hpp"
#include "../DataStructures/HashTable.hpp"
#include "../Models/NguoiDung.h"
#include "../Models/ThuThu.h"
#include "../Factories/UserFactory.h"
#include "../Exceptions/LibraryException.h"
#include "../Utils/ConfigManager.h"
#include <string>

using namespace std;

// Quan ly bo nho da hinh thong qua DoublyLinkedList<NguoiDung*> va HashTable<string, NguoiDung*>
class ReaderRepository : public IRepository<NguoiDung*, string, NguoiDung*> {
public:
    ReaderRepository(const string& path = "");
    virtual ~ReaderRepository();

    // Khong cho phep sao chep nong de tranh loi con tro treo
    ReaderRepository(const ReaderRepository&) = delete;
    ReaderRepository& operator=(const ReaderRepository&) = delete;

    void add(NguoiDung* const& user) override;
    void update(NguoiDung* const& user) override;
    bool remove(const string& maND) override;

    // Tra cuu O(1) theo maND; tra ve nullptr neu khong ton tai
    NguoiDung* findById(const string& maND) override;

    void loadFromFile() override;
    void saveToFile() override;

    const DoublyLinkedList<NguoiDung*>& getUserList() const;

    // Giai phong bo nho dong cac doi tuong NguoiDung* va lam rong repo
    void clear();

private:
    DoublyLinkedList<NguoiDung*> userList;
    HashTable<string, NguoiDung*> userHash;
    string filePath;
};

#endif // READER_REPOSITORY_H
