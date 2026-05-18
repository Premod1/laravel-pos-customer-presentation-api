# Laravel POS - Real-Time Customer Display Sync 🚀

A premium, enterprise-grade, and lightweight JavaScript library to synchronize a cashier's POS sale screen (**Sender**) with a secondary customer-facing display monitor (**Receiver**) in real-time. It leverages the modern, high-performance W3C **Web Presentation API** and includes standard browser fallback protocols for legacy environments.

---

> [!NOTE]
> 📖 **Read the Complete Tutorial on Medium:**  
> **[Building a Real-Time Customer-Facing Display in Laravel POS using the Web Presentation API](https://medium.com/@premodsuraweera1/building-a-real-time-customer-facing-display-in-laravel-pos-using-the-web-presentation-api-5cee5d25016c)**

---

## 🌟 Features

*   **Real-Time Data Streaming**: Dual-screen peer-to-peer communication without requiring expensive web-socket servers.
*   **Automatic Interception**: Monkey-patches native `localStorage.setItem` so any cashier activity (e.g., adding an item, applying discounts) is automatically streamed.
*   **Intelligent Fallback**: Gracefully falls back to browser tab cloning (`window.open`) when the browser or hardware does not support the Web Presentation API.
*   **Highly Extensible**: Fully encapsulated inside a modern, modular ES6 JavaScript class.
*   **Performance Optimized**: Only updates the DOM when actual data changes, preventing CPU-intensive layouts.

---

## 📂 File Architecture

This repository contains the production-ready synchronization library:
*   [customer-display-sync.js](./customer-display-sync.js): The core class definition handling both roles.

---

## 💻 Integration Guide

### 1. Cashier Screen (Sender Script)

Place this script on your cashier's POS view (e.g., inside your main Laravel POS Blade view or partial, such as `pos_navbar.blade.php`).

```html
<!-- Load the Sync Library -->
<script src="{{ asset('js/customer-display-sync.js') }}"></script>

<script>
document.addEventListener('DOMContentLoaded', () => {
    // Initialize the Sync Library as Sender
    const posSync = new CustomerDisplaySync({
        role: 'sender',
        displayUrl: "{{ route('sales.customerPanel') }}",
        triggerButtonId: 'customer-panel-btn',
        keysToSync: [
            'tbody-id', 
            'localStorageCustomerName', 
            'localStorageOrderDiscount', 
            'localStorageWarehouse_name', 
            'localStorageWarehouse_logo', 
            'localStorageWarehouse_address', 
            'localStorageWarehouse_phone', 
            'localStorageCashierName', 
            'localStorageTodayDate'
        ]
    });
});
</script>
```

---

### 2. Customer Panel View (Receiver Script)

Place this inside the customer-facing view (e.g., `customer_panel.blade.php`), which renders at the route specified by `sales.customerPanel`.

```html
<!-- Load the Sync Library -->
<script src="{{ asset('js/customer-display-sync.js') }}"></script>

<script>
document.addEventListener('DOMContentLoaded', () => {
    // Initialize the Sync Library as Receiver
    const posSync = new CustomerDisplaySync({
        role: 'receiver',
        onUpdate: (data) => {
            // Paint the freshly received streaming payload onto the DOM
            renderCustomerUI(data);
        }
    });

    /**
     * Paints the received data dynamically onto the DOM
     */
    function renderCustomerUI(data) {
        // 1. Update the cart items HTML table directly
        if (data['tbody-id']) {
            const tableBody = document.getElementById('customer-cart-table-body');
            if (tableBody) tableBody.innerHTML = data['tbody-id'];
        }

        // 2. Update metadata
        if (data['localStorageCustomerName']) {
            const customerEl = document.getElementById('ui-customer-name');
            if (customerEl) customerEl.innerText = data['localStorageCustomerName'];
        }
        
        if (data['localStorageOrderDiscount']) {
            const discountEl = document.getElementById('ui-discount');
            if (discountEl) discountEl.innerText = data['localStorageOrderDiscount'];
        }
        
        if (data['localStorageWarehouse_name']) {
            const shopEl = document.getElementById('ui-shop-name');
            if (shopEl) shopEl.innerText = data['localStorageWarehouse_name'];
        }
        
        console.log("[POS-Sync] Customer View updated with streaming payload.");
    }
});
</script>
```

---

## 🏆 Why is this Senior-Developer Approved?

1.  **Zero Server Cost**: Rather than consuming expensive Pusher or WebSockets bandwidth, it leverages native browser pipelines for local monitor streaming.
2.  **Robust Error Boundary**: Using standard API wrappers, if a cashier cancels the presentation popup, the system gracefully handles the error and initializes a fallback tab, guaranteeing no break in operation.
3.  **Low Memory Footprint**: Single event listener bindings, garbage-collection friendly connection listeners, and clean closures.
4.  **No Lag Monkey-Patching**: The `localStorage` interceptor does not interfere with the native call speed; it schedules the stream async so user interactions remain completely smooth.

---

## 📜 License

This project is licensed under the MIT License - see the LICENSE file for details.
