// Global App State
let appState = {
    items: [],
    stores: [],
    orders: {},
    currentBranch: sessionStorage.getItem("mp_branch") || null,
    currentRole: sessionStorage.getItem("mp_branch") ? "branch" : "landing",
    currentCategory: "All",
    currentManagerTab: "combined",
    selectedStorewiseBranch: "Evington"
};

// ==========================================================================
// INITIALIZATION
// ==========================================================================
document.addEventListener("DOMContentLoaded", () => {
    fetchInventoryData();
    
    // Set date in UI
    const today = new Date();
    const formattedDate = today.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });
    document.getElementById("summary-date").innerText = formattedDate;
    document.getElementById("inv-date").innerText = formattedDate;
    
    // Generate Requisition number
    const randomNum = Math.floor(1000 + Math.random() * 9000);
    document.getElementById("inv-no").innerText = `MP-${today.getFullYear()}-${randomNum}`;
});

// Fetch inventory data from FastAPI
async function fetchInventoryData() {
    try {
        const response = await fetch("/api/inventory");
        if (!response.ok) throw new Error("Failed to fetch inventory data.");
        
        const data = await response.json();
        appState.items = data.items;
        appState.stores = data.stores;
        appState.orders = data.orders;
        
        // Initial setup of UI components
        populateStoreSelector();
        populateCategoryTabs();
        
        // Default select first store for breakdown view
        if (appState.stores.length > 0) {
            appState.selectedStorewiseBranch = appState.stores[0];
        }
        
        // Render current view
        renderView();
        showToast("Inventory loaded successfully", "success");
    } catch (error) {
        console.error(error);
        showToast("Error loading inventory from server", "error");
    }
}

// ==========================================================================
// ROLE & NAVIGATION MANAGERS
// ==========================================================================
function switchRole(role) {
    if (role === 'branch') {
        if (appState.currentBranch) {
            appState.currentRole = 'branch';
        } else {
            appState.currentRole = 'landing';
        }
    } else if (role === 'manager') {
        const token = sessionStorage.getItem("mp_manager_token");
        if (token === "mucho-secret-token-2026") {
            appState.currentRole = 'manager';
        } else {
            appState.currentRole = 'login';
        }
    }
    
    // Update navigation buttons active state
    const isBranchActive = (appState.currentRole === 'branch' || appState.currentRole === 'landing');
    const isManagerActive = (appState.currentRole === 'manager' || appState.currentRole === 'login');
    document.getElementById("btn-role-branch").classList.toggle("active", isBranchActive);
    document.getElementById("btn-role-manager").classList.toggle("active", isManagerActive);
    
    // Update views visibility
    document.getElementById("view-landing").classList.toggle("active", appState.currentRole === 'landing');
    document.getElementById("view-login").classList.toggle("active", appState.currentRole === 'login');
    document.getElementById("view-branch").classList.toggle("active", appState.currentRole === 'branch');
    document.getElementById("view-manager").classList.toggle("active", appState.currentRole === 'manager');
    
    // Hide invoice view if switching back
    closeInvoice();
    
    // Render the active view
    renderView();
}

function renderView() {
    if (appState.currentRole === "landing") {
        renderLandingView();
    } else if (appState.currentRole === "branch") {
        populateStoreSelector();
        renderBranchView();
    } else if (appState.currentRole === "manager") {
        renderManagerView();
    }
}

// ==========================================================================
// BRANCH ORDERING VIEW
// ==========================================================================
function populateStoreSelector() {
    const activeNameEl = document.getElementById("active-branch-name");
    if (activeNameEl) activeNameEl.innerText = appState.currentBranch || "-";
    
    const summaryNameEl = document.getElementById("summary-branch-name");
    if (summaryNameEl) summaryNameEl.innerText = appState.currentBranch || "-";
}

function renderLandingView() {
    const grid = document.getElementById("branch-buttons-grid");
    grid.innerHTML = "";
    
    appState.stores.forEach(store => {
        const btn = document.createElement("button");
        btn.className = "branch-login-btn";
        btn.onclick = () => selectBranch(store);
        btn.innerHTML = `
            <i class="fa-solid fa-shop"></i>
            <span>${store} Branch</span>
        `;
        grid.appendChild(btn);
    });
}

function selectBranch(store) {
    appState.currentBranch = store;
    sessionStorage.setItem("mp_branch", store);
    showToast(`Logged in to ${store} Branch`, "success");
    switchRole('branch');
}

function logoutBranch() {
    appState.currentBranch = null;
    sessionStorage.removeItem("mp_branch");
    showToast("Logged out of branch", "info");
    switchRole('branch');
}

// Manager Authentication Handlers
async function handleLoginSubmit(event) {
    event.preventDefault();
    const usernameInput = document.getElementById("login-username");
    const passwordInput = document.getElementById("login-password");
    
    const submitBtn = event.target.querySelector("button[type='submit']");
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Authenticating...';
    
    try {
        const response = await fetch("/api/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                username: usernameInput.value,
                password: passwordInput.value
            })
        });
        
        if (!response.ok) {
            throw new Error("Invalid username or password");
        }
        
        const data = await response.json();
        sessionStorage.setItem("mp_manager_token", data.token);
        
        // Clear inputs
        usernameInput.value = "";
        passwordInput.value = "";
        
        showToast("Authenticated successfully!", "success");
        switchRole("manager");
    } catch (error) {
        showToast(error.message || "Failed to authenticate", "error");
    } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = '<i class="fa-solid fa-lock-open"></i> Login';
    }
}

function cancelLogin() {
    switchRole("branch");
}

function logoutManager() {
    sessionStorage.removeItem("mp_manager_token");
    showToast("Logged out of manager portal", "info");
    switchRole("branch");
}

function populateCategoryTabs() {
    // Extract unique categories
    const categories = ["All", ...new Set(appState.items.map(item => item.category))];
    const tabsContainer = document.getElementById("category-tabs");
    tabsContainer.innerHTML = "";
    
    categories.forEach(cat => {
        const btn = document.createElement("button");
        btn.className = `tab-btn ${cat === appState.currentCategory ? "active" : ""}`;
        btn.innerText = cat;
        btn.onclick = () => filterCategory(cat);
        tabsContainer.appendChild(btn);
    });
}

function filterCategory(category) {
    appState.currentCategory = category;
    
    // Update active class on tab buttons
    const buttons = document.querySelectorAll(".category-tabs .tab-btn");
    buttons.forEach(btn => {
        btn.classList.toggle("active", btn.innerText === category);
    });
    
    renderBranchView();
}

function changeBranch(store) {
    appState.currentBranch = store;
    document.getElementById("summary-branch-name").innerText = store;
    showToast(`Switched workspace to ${store} Branch`, "info");
    renderBranchView();
}

function renderBranchView() {
    const productsGrid = document.getElementById("products-grid");
    productsGrid.innerHTML = "";
    
    // Filter items by category if not "All"
    const filteredItems = appState.currentCategory === "All" 
        ? appState.items 
        : appState.items.filter(item => item.category === appState.currentCategory);
        
    filteredItems.forEach(item => {
        const qty = appState.orders[appState.currentBranch]?.[item.id] || 0;
        const card = document.createElement("div");
        card.className = `product-card ${qty > 0 ? "has-quantity" : ""}`;
        card.id = `card-${item.id}`;
        
        card.innerHTML = `
            <div class="product-img-wrapper">
                <img src="/static/images/${item.image}" class="product-img" alt="${item.name}">
                <span class="product-category-badge">${item.category}</span>
            </div>
            <div class="product-info">
                <h4 class="product-name">${item.name}</h4>
                <div class="product-meta">
                    <span class="product-packaging">${item.packaging}</span>
                    <span class="product-price">£${item.price.toFixed(2)}</span>
                </div>
                <div class="product-controls">
                    <button class="qty-btn" onclick="updateItemQty('${item.id}', -1)"><i class="fa-solid fa-minus"></i></button>
                    <input type="number" class="qty-input" id="qty-input-${item.id}" value="${qty}" min="0" onchange="setItemQtyDirect('${item.id}', this.value)">
                    <button class="qty-btn" onclick="updateItemQty('${item.id}', 1)"><i class="fa-solid fa-plus"></i></button>
                </div>
            </div>
        `;
        productsGrid.appendChild(card);
    });
    
    renderOrderSummary();
}

function updateItemQty(itemId, delta) {
    const store = appState.currentBranch;
    if (!appState.orders[store]) {
        appState.orders[store] = {};
    }
    
    let currentQty = appState.orders[store][itemId] || 0;
    let newQty = currentQty + delta;
    if (newQty < 0) newQty = 0;
    
    appState.orders[store][itemId] = newQty;
    
    // Update input element without full re-render for performance/focus
    const input = document.getElementById(`qty-input-${itemId}`);
    if (input) input.value = newQty;
    
    // Update card styling class
    const card = document.getElementById(`card-${itemId}`);
    if (card) {
        card.classList.toggle("has-quantity", newQty > 0);
    }
    
    renderOrderSummary();
}

function setItemQtyDirect(itemId, value) {
    const store = appState.currentBranch;
    let qty = parseInt(value) || 0;
    if (qty < 0) qty = 0;
    
    if (!appState.orders[store]) {
        appState.orders[store] = {};
    }
    appState.orders[store][itemId] = qty;
    
    const card = document.getElementById(`card-${itemId}`);
    if (card) {
        card.classList.toggle("has-quantity", qty > 0);
    }
    
    renderOrderSummary();
}

function renderOrderSummary() {
    const listContainer = document.getElementById("summary-items-list");
    listContainer.innerHTML = "";
    
    const store = appState.currentBranch;
    const branchOrders = appState.orders[store] || {};
    
    let uniqueCount = 0;
    let totalQty = 0;
    
    Object.entries(branchOrders).forEach(([itemId, qty]) => {
        if (qty > 0) {
            const item = appState.items.find(i => i.id === itemId);
            if (item) {
                uniqueCount++;
                totalQty += qty;
                
                const row = document.createElement("div");
                row.className = "summary-item-row";
                row.innerHTML = `
                    <span class="summary-item-name">${item.name}</span>
                    <span class="summary-item-qty">${qty}</span>
                `;
                listContainer.appendChild(row);
            }
        }
    });
    
    if (uniqueCount === 0) {
        listContainer.innerHTML = '<p class="empty-state">No items added to order yet. Adjust quantities on the left.</p>';
    }
    
    document.getElementById("summary-unique-count").innerText = uniqueCount;
    document.getElementById("summary-total-qty").innerText = totalQty;
}

// Submit branch order to FastAPI
async function submitBranchOrder() {
    const store = appState.currentBranch;
    const branchOrders = appState.orders[store] || {};
    
    // Compile items to send
    const submittedItems = {};
    let totalQty = 0;
    
    Object.entries(branchOrders).forEach(([itemId, qty]) => {
        if (qty > 0) {
            submittedItems[itemId] = qty;
            totalQty += qty;
        }
    });
    
    if (totalQty === 0) {
        showToast("Cannot submit an empty order sheet.", "warning");
        return;
    }
    
    const submitBtn = document.getElementById("btn-submit-order");
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Submitting...';
    
    try {
        const response = await fetch("/api/order", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                store: store,
                items: submittedItems
            })
        });
        
        if (!response.ok) throw new Error("Order submission failed.");
        
        showToast(`Order sheet for ${store} submitted successfully (${totalQty} units)!`, "success");
    } catch (error) {
        console.error(error);
        showToast("Error submitting order to backend server", "error");
    } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Submit Requisition';
    }
}

// ==========================================================================
// MANAGER DASHBOARD VIEW
// ==========================================================================
function renderManagerView() {
    calculateAndRenderKPIs();
    
    if (appState.currentManagerTab === "combined") {
        renderCombinedStockSheet();
    } else {
        renderStorewiseBreakdown();
    }
}

function switchManagerTab(tab) {
    appState.currentManagerTab = tab;
    
    document.getElementById("mgr-tab-combined").classList.toggle("active", tab === 'combined');
    document.getElementById("mgr-tab-storewise").classList.toggle("active", tab === 'storewise');
    
    document.getElementById("manager-tab-content-combined").classList.toggle("active", tab === 'combined');
    document.getElementById("manager-tab-content-storewise").classList.toggle("active", tab === 'storewise');
    
    renderManagerView();
}

function calculateAndRenderKPIs() {
    let stockVal = 0;
    let totalDemand = 0;
    let procurementCount = 0;
    let procurementCost = 0;
    
    appState.items.forEach(item => {
        // Warehouse valuation
        stockVal += item.stock * item.price;
        
        // Sum orders across all stores
        let itemDemand = 0;
        appState.stores.forEach(store => {
            itemDemand += appState.orders[store]?.[item.id] || 0;
        });
        
        totalDemand += itemDemand;
        
        // Deficit check
        const diff = itemDemand - item.stock;
        if (diff > 0) {
            procurementCount++;
            procurementCost += diff * item.price;
        }
    });
    
    document.getElementById("kpi-stock-val").innerText = `£${stockVal.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    document.getElementById("kpi-total-demand").innerText = `${totalDemand.toLocaleString('en-GB')} units`;
    document.getElementById("kpi-procurement-count").innerText = `${procurementCount} items`;
    document.getElementById("kpi-procurement-cost").innerText = `£${procurementCost.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function renderCombinedStockSheet() {
    const tbody = document.getElementById("combined-stock-tbody");
    tbody.innerHTML = "";
    
    // Update headers dynamically for store columns
    const dynamicHeaders = document.getElementById("dynamic-branch-headers");
    // Clear out existing dynamic headers if any (by finding store class headers)
    const existingStoreHeaders = document.querySelectorAll(".store-header-col");
    existingStoreHeaders.forEach(el => el.remove());
    
    appState.stores.forEach(store => {
        const th = document.createElement("th");
        th.className = "store-header-col";
        th.innerText = store;
        // Insert before total-requested-header
        dynamicHeaders.parentNode.insertBefore(th, document.querySelector(".total-requested-header"));
    });
    
    appState.items.forEach(item => {
        const tr = document.createElement("tr");
        
        // Calculate total requested for this item
        let totalRequested = 0;
        let branchCells = "";
        
        appState.stores.forEach(store => {
            const qty = appState.orders[store]?.[item.id] || 0;
            totalRequested += qty;
            branchCells += `<td style="text-align: center; color: ${qty > 0 ? "white" : "var(--color-text-muted)"}; font-weight: ${qty > 0 ? "600" : "400"}">${qty}</td>`;
        });
        
        // Deficit and Cost
        const deficit = totalRequested - item.stock;
        let statusBadge = "";
        let newOrder = 0;
        let itemCost = 0;
        
        if (deficit > 0) {
            statusBadge = `<span class="badge-deficit">Deficit (-${deficit})</span>`;
            newOrder = deficit;
            itemCost = newOrder * item.price;
        } else {
            statusBadge = `<span class="badge-surplus">Surplus (+${Math.abs(deficit)})</span>`;
        }
        
        tr.innerHTML = `
            <td>
                <div style="font-weight: 600; color: white;">${item.name}</div>
                <div style="font-size: 0.75rem; color: var(--color-text-secondary);">${item.category} &bull; ${item.packaging}</div>
            </td>
            <td style="font-weight: 500;">£${item.price.toFixed(2)}</td>
            <td class="warehouse-cell">
                <input type="number" class="inline-stock-input" id="stock-input-${item.id}" value="${item.stock}" min="0" onchange="updateWarehouseStock('${item.id}', this.value)">
            </td>
            ${branchCells}
            <td class="total-requested-cell">${totalRequested}</td>
            <td>${statusBadge}</td>
            <td class="procure-cell" style="color: ${newOrder > 0 ? "var(--color-primary)" : "var(--color-text-muted)"}; font-weight: ${newOrder > 0 ? "700" : "400"}">${newOrder}</td>
            <td class="cost-cell" style="color: ${itemCost > 0 ? "white" : "var(--color-text-muted)"}">£${itemCost.toFixed(2)}</td>
        `;
        tbody.appendChild(tr);
    });
}

// Inline stock edit API submission
async function updateWarehouseStock(itemId, stockStr) {
    const newStock = parseInt(stockStr);
    if (isNaN(newStock) || newStock < 0) {
        showToast("Invalid stock quantity entered.", "warning");
        return;
    }
    
    try {
        const response = await fetch("/api/stock", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                item_id: itemId,
                stock: newStock
            })
        });
        
        if (!response.ok) throw new Error("Stock update failed.");
        
        // Update local state
        const item = appState.items.find(i => i.id === itemId);
        if (item) item.stock = newStock;
        
        // Success animations & update calculations
        const inputEl = document.getElementById(`stock-input-${itemId}`);
        if (inputEl) {
            inputEl.classList.add("updated-flash");
            setTimeout(() => inputEl.classList.remove("updated-flash"), 1000);
        }
        
        calculateAndRenderKPIs();
        
        // Update individual cells dynamically without full re-render
        // We will just find the row and update total deficit, cost, status
        let totalRequested = 0;
        appState.stores.forEach(store => {
            totalRequested += appState.orders[store]?.[itemId] || 0;
        });
        const deficit = totalRequested - newStock;
        
        // Re-draw table row to accurately reflect columns if needed, 
        // or just let renderCombinedStockSheet run. Since it is fast enough, let's just refresh sheet values.
        renderCombinedStockSheet();
        
        showToast(`Stock updated for ${item ? item.name : itemId}`, "success");
    } catch (error) {
        console.error(error);
        showToast("Error updating stock on server", "error");
    }
}

function renderStorewiseBreakdown() {
    const listContainer = document.getElementById("storewise-list");
    listContainer.innerHTML = "";
    
    appState.stores.forEach(store => {
        // Count number of items ordered by this branch
        let orderedCount = 0;
        Object.values(appState.orders[store] || {}).forEach(qty => {
            if (qty > 0) orderedCount++;
        });
        
        const btn = document.createElement("button");
        btn.className = `store-select-btn ${store === appState.selectedStorewiseBranch ? "active" : ""}`;
        btn.onclick = () => selectStorewiseBranch(store);
        btn.innerHTML = `
            <span><i class="fa-solid fa-store"></i> ${store}</span>
            <span class="badge-count">${orderedCount} items</span>
        `;
        listContainer.appendChild(btn);
    });
    
    renderStorewiseDetails();
}

function selectStorewiseBranch(store) {
    appState.selectedStorewiseBranch = store;
    
    // Toggle active classes
    const buttons = document.querySelectorAll(".store-select-btn");
    buttons.forEach(btn => {
        btn.classList.toggle("active", btn.innerText.includes(store));
    });
    
    renderStorewiseDetails();
}

function renderStorewiseDetails() {
    const store = appState.selectedStorewiseBranch;
    document.getElementById("storewise-detail-title").innerText = `${store} Branch Order Requisition`;
    
    const tbody = document.getElementById("storewise-details-tbody");
    tbody.innerHTML = "";
    
    const branchOrders = appState.orders[store] || {};
    let totalQty = 0;
    let totalValuation = 0;
    
    appState.items.forEach(item => {
        const qty = branchOrders[item.id] || 0;
        if (qty > 0) {
            totalQty += qty;
            const itemTotal = qty * item.price;
            totalValuation += itemTotal;
            
            const tr = document.createElement("tr");
            tr.innerHTML = `
                <td>
                    <div style="font-weight: 600; color: white;">${item.name}</div>
                    <div style="font-size: 0.75rem; color: var(--color-text-secondary);">${item.category}</div>
                </td>
                <td><span class="product-packaging">${item.packaging}</span></td>
                <td>£${item.price.toFixed(2)}</td>
                <td style="font-weight: 600; color: var(--color-secondary);">${qty}</td>
                <td style="font-weight: 600; color: white;">£${itemTotal.toFixed(2)}</td>
            `;
            tbody.appendChild(tr);
        }
    });
    
    if (totalQty === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="5" style="text-align: center; color: var(--color-text-muted); padding: 3rem 0;">
                    <i class="fa-solid fa-basket-shopping" style="font-size: 2rem; margin-bottom: 0.5rem; display: block;"></i>
                    No items requisitioned by this branch.
                </td>
            </tr>
        `;
    }
    
    document.getElementById("storewise-total-qty").innerText = totalQty;
    document.getElementById("storewise-total-val").innerText = `£${totalValuation.toFixed(2)}`;
}

// ==========================================================================
// INVOICE REQUISITION DOCUMENT GENERATOR
// ==========================================================================
function generateInvoice() {
    const tbody = document.getElementById("invoice-items-tbody");
    tbody.innerHTML = "";
    
    let subtotal = 0;
    let itemsCount = 0;
    
    appState.items.forEach(item => {
        // Aggregate demand
        let totalRequested = 0;
        appState.stores.forEach(store => {
            totalRequested += appState.orders[store]?.[item.id] || 0;
        });
        
        const deficit = totalRequested - item.stock;
        if (deficit > 0) {
            itemsCount++;
            const cost = deficit * item.price;
            subtotal += cost;
            
            const tr = document.createElement("tr");
            tr.innerHTML = `
                <td>
                    <strong style="color: #0f172a;">${item.name}</strong>
                    <div style="font-size: 0.75rem; color: #64748b;">${item.category}</div>
                </td>
                <td>${item.packaging}</td>
                <td class="align-right">£${item.price.toFixed(2)}</td>
                <td class="align-right" style="font-weight: 600; color: #0f172a;">${deficit}</td>
                <td class="align-right" style="font-weight: 600; color: #0f172a;">£${cost.toFixed(2)}</td>
            `;
            tbody.appendChild(tr);
        }
    });
    
    if (itemsCount === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="5" style="text-align: center; color: #64748b; padding: 4rem 0;">
                    <i class="fa-solid fa-clipboard-check" style="font-size: 2.5rem; margin-bottom: 0.75rem; display: block; color: var(--color-success);"></i>
                    <strong>All branches fully stocked!</strong><br>
                    Warehouse reserves are currently sufficient to cover all requests. No replenishment needed.
                </td>
            </tr>
        `;
    }
    
    const vat = subtotal * 0.20; // 20% VAT standard UK
    const grandTotal = subtotal + vat;
    
    document.getElementById("inv-subtotal").innerText = `£${subtotal.toFixed(2)}`;
    document.getElementById("inv-vat").innerText = `£${vat.toFixed(2)}`;
    document.getElementById("inv-grand-total").innerText = `£${grandTotal.toFixed(2)}`;
    
    // Show Invoice and hide manager view (it adds "active" to invoice container)
    document.getElementById("view-invoice").classList.add("active");
    // Hide standard elements to avoid layout pollution
    document.getElementById("view-branch").classList.remove("active");
    document.getElementById("view-manager").classList.remove("active");
    
    showToast("Invoice View generated", "success");
}

function closeInvoice() {
    document.getElementById("view-invoice").classList.remove("active");
    // Restore correct view
    if (appState.currentRole === 'manager') {
        document.getElementById("view-manager").classList.add("active");
        renderManagerView();
    } else if (appState.currentRole === 'branch') {
        document.getElementById("view-branch").classList.add("active");
        renderBranchView();
    } else {
        document.getElementById("view-landing").classList.add("active");
        renderLandingView();
    }
}

// ==========================================================================
// TOAST SYSTEM
// ==========================================================================
function showToast(message, type = "info") {
    const container = document.getElementById("toast-container");
    if (!container) return;
    
    const toast = document.createElement("div");
    toast.className = `toast toast-${type}`;
    
    let iconClass = "fa-circle-info";
    if (type === "success") iconClass = "fa-circle-check";
    if (type === "warning") iconClass = "fa-triangle-exclamation";
    if (type === "error") iconClass = "fa-circle-xmark";
    
    toast.innerHTML = `
        <i class="fa-solid ${iconClass}"></i>
        <span>${message}</span>
    `;
    
    container.appendChild(toast);
    
    // Animate out and remove
    setTimeout(() => {
        toast.classList.add("toast-out");
        toast.addEventListener("animationend", () => {
            toast.remove();
        });
    }, 3500);
}
