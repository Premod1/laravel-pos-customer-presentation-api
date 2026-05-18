/**
 * customer-display-sync.js
 * 
 * --- Real-Time Customer Panel Sync using Web Presentation API ---
 * 
 * This library provides a clean, object-oriented, and robust interface 
 * to synchronize a cashier's POS sale screen (Sender) with a secondary 
 * customer-facing display monitor (Receiver) using the modern W3C Web Presentation API.
 * 
 * FEATURES:
 * - Real-time websocket-like streaming via browser peer-to-peer Presentation API.
 * - Automatic localStorage interception to trigger sync events on state changes.
 * - Secure fallback support using `window.open` and standard browser event sharing.
 * - Complete encapsulation inside an elegant, robust, and highly customizable ES6 class.
 * 
 * @author POS Integration Team
 * @version 1.0.0
 * @license MIT
 */

class CustomerDisplaySync {
    /**
     * Initializes the synchronization manager.
     * 
     * @param {Object} config - Configuration options
     * @param {'sender'|'receiver'} config.role - The screen's execution context
     * @param {string} config.displayUrl - Laravel Route or Absolute URL rendering the Customer Panel
     * @param {Array<string>} [config.keysToSync] - LocalStorage keys monitored for data replication
     * @param {string} [config.triggerButtonId] - DOM selector ID of the button initiating presentation
     * @param {Function} [config.onUpdate] - Callback fired when Receiver screen receives a live update
     */
    constructor(config) {
        if (!config || !config.role) {
            throw new Error("CustomerDisplaySync: 'role' ('sender' or 'receiver') is a required configuration field.");
        }

        this.role = config.role;
        this.displayUrl = config.displayUrl || '';
        this.triggerButtonId = config.triggerButtonId || 'customer-panel-btn';
        this.onUpdate = config.onUpdate || null;

        // Default monitored POS state keys
        this.keysToSync = config.keysToSync || [
            'tbody-id', 
            'localStorageCustomerName', 
            'localStorageOrderDiscount', 
            'localStorageWarehouse_name', 
            'localStorageWarehouse_logo', 
            'localStorageWarehouse_address', 
            'localStorageWarehouse_phone', 
            'localStorageCashierName', 
            'localStorageTodayDate'
        ];

        this.presentationConnection = null;
        this.presentationRequest = null;

        this.init();
    }

    /**
     * Initializes the sync system based on screen context.
     * @private
     */
    init() {
        if (this.role === 'sender') {
            this.initSender();
        } else if (this.role === 'receiver') {
            this.initReceiver();
        }
    }

    // ==========================================
    // SENDER (CASHIER POS SCREEN)
    // ==========================================

    /**
     * Sets up the Presentation Request and attaches event handlers on Cashier Screen.
     * @private
     */
    initSender() {
        console.log('%c[POS-Sync] Initializing Sender (Cashier View)...', 'color: #1cc88a; font-weight: bold;');
        
        if (window.PresentationRequest && this.displayUrl) {
            this.presentationRequest = new PresentationRequest([this.displayUrl]);
            
            if (navigator.presentation && navigator.presentation.defaultRequest) {
                navigator.presentation.defaultRequest = this.presentationRequest;
            }
        }

        // Bind presentation trigger button
        const customerPanelBtn = document.getElementById(this.triggerButtonId);
        if (customerPanelBtn) {
            customerPanelBtn.addEventListener('click', (e) => this.startCustomerDisplay(e));
        }

        // Intercept native localStorage.setItem to auto-sync on updates
        this.interceptLocalStorage();
    }

    /**
     * Streams the designated POS state variables as a structured JSON payload.
     * Fired automatically on localStorage mutation.
     */
    sendUpdateToPresentation() {
        if (this.presentationConnection && this.presentationConnection.state === 'connected') {
            const data = {};
            this.keysToSync.forEach(key => {
                data[key] = localStorage.getItem(key) || '';
            });

            try {
                this.presentationConnection.send(JSON.stringify({
                    type: 'update',
                    data: data
                }));
                console.log('%c[POS-Sync] Successfully streamed live cart update to Customer Display.', 'color: #2196f3;');
            } catch (err) {
                console.error('[POS-Sync] Error streaming presentation update:', err);
            }
        }
    }

    /**
     * Monitors active Presentation connection lifecycle & events.
     * @param {PresentationConnection} connection - Active presentation channel
     * @private
     */
    trackConnection(connection) {
        this.presentationConnection = connection;

        connection.onconnect = () => {
            console.log('%c[POS-Sync] Presentation Connection Active.', 'color: #1cc88a; font-weight: bold;');
            this.sendUpdateToPresentation(); // Trigger initial state synchronization immediately
        };

        connection.onclose = () => {
            console.warn('[POS-Sync] Presentation Connection Closed.');
            this.presentationConnection = null;
        };

        connection.onterminate = () => {
            console.warn('[POS-Sync] Presentation Connection Terminated.');
            this.presentationConnection = null;
        };

        connection.onmessage = (event) => {
            console.log('[POS-Sync] Message received from display panel:', event.data);
        };
    }

    /**
     * Starts the Presentation Display. Uses native chrome/OS selection popup.
     * Falls back gracefully to `window.open` if unsupported or declined.
     * 
     * @param {Event} [e] - Click Event
     */
    startCustomerDisplay(e) {
        if (e) e.preventDefault();

        if (window.PresentationRequest) {
            if (!this.presentationRequest) {
                this.presentationRequest = new PresentationRequest([this.displayUrl]);
            }

            this.presentationRequest.start()
                .then(connection => {
                    console.log(`%c[POS-Sync] Presentation started successfully. Connection ID: ${connection.id}`, 'color: #1cc88a;');
                    this.trackConnection(connection);
                })
                .catch(error => {
                    console.warn('[POS-Sync] Presentation request failed/cancelled. Falling back to default window popup.', error);
                    // Safe fallback for user cancellations or permission denials
                    if (error.name !== 'NotAllowedError') {
                        window.open(this.displayUrl, '_blank');
                    }
                });
        } else {
            console.log('[POS-Sync] Presentation API unsupported. Launching browser fallback tab...');
            window.open(this.displayUrl, '_blank');
        }
    }

    /**
     * Overrides native `localStorage.setItem` to intercept POS updates in real-time.
     * Fills the need for a reactive state manager on a standard HTML/Vanilla JS layout.
     * @private
     */
    interceptLocalStorage() {
        const originalSetItem = localStorage.setItem;
        const self = this;

        localStorage.setItem = function(key, value) {
            // Invoke native browser execution first
            originalSetItem.apply(this, arguments);

            // If a monitored key was modified, trigger streaming
            if (self.keysToSync.includes(key)) {
                self.sendUpdateToPresentation();
            }
        };
    }

    // ==========================================
    // RECEIVER (CUSTOMER SECONDARY DISPLAY)
    // ==========================================

    /**
     * Registers receivers and configures active connection pipelines.
     * @private
     */
    initReceiver() {
        console.log('%c[POS-Sync] Initializing Receiver (Customer Panel)...', 'color: #2196f3; font-weight: bold;');

        if (navigator.presentation && navigator.presentation.receiver) {
            navigator.presentation.receiver.connectionList.then(list => {
                list.connections.forEach(connection => {
                    this.setupReceiverConnection(connection);
                });
            });

            navigator.presentation.receiver.onconnectionavailable = (event) => {
                this.setupReceiverConnection(event.connection);
            };
        }
    }

    /**
     * Attaches message listeners and parses incoming data packages on Receiver side.
     * @param {PresentationConnection} connection - Connected Presentation Connection
     * @private
     */
    setupReceiverConnection(connection) {
        connection.onmessage = (event) => {
            try {
                const payload = JSON.parse(event.data);
                
                if (payload.type === 'update') {
                    // Update receiver local state for fallback and consistency
                    for (const key in payload.data) {
                        localStorage.setItem(key, payload.data[key]);
                    }

                    // Fires UI paint callback with freshly unpacked payload
                    if (typeof this.onUpdate === 'function') {
                        this.onUpdate(payload.data);
                    }
                }
            } catch (err) {
                console.error("[POS-Sync] Receiver failed to parse incoming payload:", err);
            }
        };

        connection.onclose = () => {
            console.warn('[POS-Sync] Cashier disconnected from presentation.');
        };

        connection.onterminate = () => {
            console.warn('[POS-Sync] Presentation terminated by Cashier.');
        };
    }
}

// Export module for ES6/CommonJS environments, preserving pure global context for Blade imports
if (typeof module !== 'undefined' && module.exports) {
    module.exports = CustomerDisplaySync;
} else {
    window.CustomerDisplaySync = CustomerDisplaySync;
}
