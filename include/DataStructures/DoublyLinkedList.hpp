#ifndef DOUBLY_LINKED_LIST_HPP
#define DOUBLY_LINKED_LIST_HPP

#include "../Interfaces/ISortStrategy.h"

using namespace std;

// Cau truc Node dai dien cho mot phan tu trong danh sach lien ket doi
template <typename T>
struct Node {
    T data;
    Node<T>* prev;
    Node<T>* next;

    Node(const T& value) : data(value), prev(nullptr), next(nullptr) {}
};

// Danh sach lien ket doi tu cai dat dung con tro tho
template <typename T>
class DoublyLinkedList {
public:
    DoublyLinkedList() : head(nullptr), tail(nullptr) {}

    ~DoublyLinkedList() {
        clear();
    }

    // Khong cho phep sao chep nong de tranh loi con tro treo (dangling pointer)
    DoublyLinkedList(const DoublyLinkedList<T>&) = delete;
    DoublyLinkedList<T>& operator=(const DoublyLinkedList<T>&) = delete;

    // Chen phan tu vao cuoi danh sach, tra ve con tro T* tro truc tiep vao data trong node
    // Con tro nay duoc luu vao HashTable de tra cuu O(1)
    T* insertTail(const T& value) {
        Node<T>* newNode = new Node<T>(value);

        if (head == nullptr) {
            head = newNode;
            tail = newNode;
        } else {
            tail->next = newNode;
            newNode->prev = tail;
            tail = newNode;
        }

        return &(newNode->data);
    }

    // Xoa mot node cu the khoi danh sach va giai phong bo nho
    bool removeNode(Node<T>* target) {
        if (target == nullptr || head == nullptr) {
            return false;
        }

        if (target == head) {
            // Node o dau danh sach
            head = target->next;
            if (head != nullptr) {
                head->prev = nullptr;
            } else {
                tail = nullptr;
            }
        } else if (target == tail) {
            // Node o cuoi danh sach
            tail = target->prev;
            if (tail != nullptr) {
                tail->next = nullptr;
            } else {
                head = nullptr;
            }
        } else {
            // Node o giua danh sach
            if (target->prev != nullptr) {
                target->prev->next = target->next;
            }
            if (target->next != nullptr) {
                target->next->prev = target->prev;
            }
        }

        delete target;
        return true;
    }

    // Thuc hien Merge Sort tai cho dua tren chien luoc ISortStrategy
    void mergeSort(const ISortStrategy<T>& strategy) {
        if (head == nullptr || head->next == nullptr) {
            return;
        }

        head = mergeSortHelper(head, strategy);

        // Cap nhat lai con tro tail sau khi noi lai cac node
        Node<T>* curr = head;
        while (curr != nullptr && curr->next != nullptr) {
            curr = curr->next;
        }
        tail = curr;
    }

    void clear() {
        Node<T>* curr = head;
        while (curr != nullptr) {
            Node<T>* temp = curr;
            curr = curr->next;
            delete temp;
        }
        head = nullptr;
        tail = nullptr;
    }

    Node<T>* getHead() const {
        return head;
    }

private:
    // Tach danh sach lam doi bang ky thuat hai con tro fast va slow
    Node<T>* split(Node<T>* source) {
        if (source == nullptr || source->next == nullptr) {
            return nullptr;
        }

        Node<T>* fast = source;
        Node<T>* slow = source;

        // Con tro fast di chuyen 2 buoc, slow di chuyen 1 buoc
        while (fast->next != nullptr && fast->next->next != nullptr) {
            fast = fast->next->next;
            slow = slow->next;
        }

        Node<T>* secondHalf = slow->next;
        slow->next = nullptr;
        if (secondHalf != nullptr) {
            secondHalf->prev = nullptr;
        }

        return secondHalf;
    }

    // Tron hai danh sach da sap xep bang cach noi lai con tro next/prev tai cho (in-place)
    // Khong hoan doi gia tri data de giu nguyen dia chi bo nho ma HashTable dang tro toi
    Node<T>* merge(Node<T>* first, Node<T>* second, const ISortStrategy<T>& strategy) {
        if (first == nullptr) {
            return second;
        }
        if (second == nullptr) {
            return first;
        }

        Node<T>* resultHead = nullptr;
        Node<T>* current = nullptr;

        if (strategy.shouldComeBefore(first->data, second->data)) {
            resultHead = first;
            first = first->next;
        } else {
            resultHead = second;
            second = second->next;
        }
        resultHead->prev = nullptr;
        current = resultHead;

        while (first != nullptr && second != nullptr) {
            if (strategy.shouldComeBefore(first->data, second->data)) {
                current->next = first;
                first->prev = current;
                current = first;
                first = first->next;
            } else {
                current->next = second;
                second->prev = current;
                current = second;
                second = second->next;
            }
        }

        if (first != nullptr) {
            current->next = first;
            first->prev = current;
        } else if (second != nullptr) {
            current->next = second;
            second->prev = current;
        }

        return resultHead;
    }

    // De quy Merge Sort: chia doi, sap xep tung nua roi tron lai
    Node<T>* mergeSortHelper(Node<T>* source, const ISortStrategy<T>& strategy) {
        if (source == nullptr || source->next == nullptr) {
            return source;
        }

        Node<T>* secondHalf = split(source);
        source = mergeSortHelper(source, strategy);
        secondHalf = mergeSortHelper(secondHalf, strategy);
        return merge(source, secondHalf, strategy);
    }

    Node<T>* head;
    Node<T>* tail;
};

#endif // DOUBLY_LINKED_LIST_HPP
