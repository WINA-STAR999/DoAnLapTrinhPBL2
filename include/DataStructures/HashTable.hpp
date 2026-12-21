#ifndef HASH_TABLE_HPP
#define HASH_TABLE_HPP

#include <string>

using namespace std;

// Node luu cap (key, value) trong chuoi bucket khi xay ra dung do (Separate Chaining)
template <typename K, typename V>
struct HashNode {
    K key;
    V value;
    HashNode<K, V>* next;

    HashNode(const K& k, const V& val) : key(k), value(val), next(nullptr) {}
};

// Bang bam tu cai dat theo phuong phap noi ket rieng biet (Separate Chaining)
template <typename K, typename V>
class HashTable {
public:
    HashTable(int size = 101) : tableSize(size) {
        table = new HashNode<K, V>*[tableSize];
        for (int i = 0; i < tableSize; i++) {
            table[i] = nullptr;
        }
    }

    ~HashTable() {
        clear();
        delete[] table;
        table = nullptr;
    }

    // Khong cho phep sao chep nong de dam bao an toan bo nho con tro tho
    HashTable(const HashTable<K, V>&) = delete;
    HashTable<K, V>& operator=(const HashTable<K, V>&) = delete;

    // Ham bam chuoi da thuc: h = (h * 31 + c) % tableSize
    int hashFunction(const string& key) const {
        unsigned long hash = 0;
        for (int i = 0; i < (int)key.length(); i++) {
            unsigned char c = (unsigned char)key[i];
            hash = (hash * 31 + c) % tableSize;
        }
        return (int)hash;
    }

    // Them hoac cap nhat cap (key, value); chen vao dau bucket chain trong O(1)
    void insert(const K& key, V value) {
        int index = hashFunction(key);

        HashNode<K, V>* curr = table[index];
        while (curr != nullptr) {
            if (curr->key == key) {
                curr->value = value;
                return;
            }
            curr = curr->next;
        }

        HashNode<K, V>* newNode = new HashNode<K, V>(key, value);
        newNode->next = table[index];
        table[index] = newNode;
    }

    // Tra cuu gia tri theo key trong O(1) trung binh; tra ve nullptr neu khong thay
    V search(const K& key) const {
        int index = hashFunction(key);

        HashNode<K, V>* curr = table[index];
        while (curr != nullptr) {
            if (curr->key == key) {
                return curr->value;
            }
            curr = curr->next;
        }

        return nullptr;
    }

    bool remove(const K& key) {
        int index = hashFunction(key);

        HashNode<K, V>* curr = table[index];
        HashNode<K, V>* prev = nullptr;

        while (curr != nullptr) {
            if (curr->key == key) {
                if (prev == nullptr) {
                    table[index] = curr->next;
                } else {
                    prev->next = curr->next;
                }

                delete curr;
                return true;
            }
            prev = curr;
            curr = curr->next;
        }

        return false;
    }

    void clear() {
        for (int i = 0; i < tableSize; i++) {
            HashNode<K, V>* curr = table[i];
            while (curr != nullptr) {
                HashNode<K, V>* temp = curr;
                curr = curr->next;
                delete temp;
            }
            table[i] = nullptr;
        }
    }

private:
    HashNode<K, V>** table; // Mang con tro tro den dau cac bucket chain
    int tableSize;          // Kich thuoc bang bam (mac dinh 101 tu ConfigManager)
};

#endif // HASH_TABLE_HPP
