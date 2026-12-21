#ifndef BOOK_REPOSITORY_H
#define BOOK_REPOSITORY_H

#include "../Interfaces/IRepository.h"
#include "../Interfaces/ISortStrategy.h"
#include "../DataStructures/DoublyLinkedList.hpp"
#include "../DataStructures/HashTable.hpp"
#include "../Models/Sach.h"
#include "../Exceptions/LibraryException.h"
#include "../Utils/ConfigManager.h"
#include <string>

using namespace std;

// Ket hop DoublyLinkedList<Sach> (luu tru thuc the) va HashTable<string, Sach*> (chi muc O(1))
class BookRepository : public IRepository<Sach, string> {
public:
    BookRepository(const string& path = "");
    virtual ~BookRepository() = default;

    void add(const Sach& s) override;

    // Cap nhat tai cho (in-place) tren con tro lay tu bang bam de giu nguyen dia chi trong HashTable
    void update(const Sach& s) override;

    bool remove(const string& maSach) override;

    // Tra cuu O(1) theo ma sach; tra ve nullptr neu khong tim thay
    Sach* findById(const string& maSach) override;

    void loadFromFile() override;
    void saveToFile() override;

    const DoublyLinkedList<Sach>& getBookList() const;

    // Sap xep tai cho bang Merge Sort: chi noi lai con tro next/prev nen HashTable van hop le
    void sort(const ISortStrategy<Sach>& strategy);

    void clear();

    void saveImageFile(const string& duongDanFile, const unsigned char* duLieu, int kichThuoc);
    bool imageFileExists(const string& duongDanFile) const;
    bool readImageFile(const string& duongDanFile, unsigned char*& outDuLieu, int& outKichThuoc) const;

private:
    DoublyLinkedList<Sach> bookList;     // So huu cac doi tuong Sach trong RAM
    HashTable<string, Sach*> bookHash;   // Luu con tro Sach* tro truc tiep vao Node trong bookList
    string filePath;                     // Duong dan file data/books.txt
};

#endif // BOOK_REPOSITORY_H
