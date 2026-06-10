from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel
import os
from typing import Dict, List

app = FastAPI(title="Mucho Picante Inventory Management")

# Define initial items data matching the Excel sheet
# Prices are in GBP (£)
ITEMS = [
    # Tacos & Nachos
    {"id": "tacos_1kg", "name": "Tacos 1kg pack", "category": "Tacos & Nachos", "image": "tacos.png", "packaging": "1kg pack", "stock": 0, "price": 12.50},
    {"id": "nachos_500g", "name": "Nachos (500gm)", "category": "Tacos & Nachos", "image": "nachos.png", "packaging": "500g pack", "stock": 0, "price": 4.20},
    
    # Spices & Sauces
    {"id": "valentina", "name": "Valentina (24 bottle)", "category": "Spices & Sauces", "image": "sauces.png", "packaging": "24 bottle case", "stock": 0, "price": 38.00},
    {"id": "chipotle", "name": "Chipotle", "category": "Spices & Sauces", "image": "sauces.png", "packaging": "1 tin", "stock": 0, "price": 8.50},
    {"id": "habenaro", "name": "Habenaro", "category": "Spices & Sauces", "image": "sauces.png", "packaging": "1 bottle", "stock": 0, "price": 9.00},
    {"id": "salsa", "name": "Salsa (4 bottle)", "category": "Spices & Sauces", "image": "sauces.png", "packaging": "4 bottle pack", "stock": 0, "price": 14.00},
    {"id": "maggie_masala", "name": "Maggie masala (4bottle)", "category": "Spices & Sauces", "image": "sauces.png", "packaging": "4 bottle pack", "stock": 0, "price": 6.50},
    {"id": "tajin_powder", "name": "Tajin Powder x1", "category": "Spices & Sauces", "image": "sauces.png", "packaging": "1 shaker", "stock": 0, "price": 5.50},
    {"id": "chamoy_sauce", "name": "Chamoy Sauce x1", "category": "Spices & Sauces", "image": "sauces.png", "packaging": "1 bottle", "stock": 0, "price": 6.00},
    {"id": "black_pepper", "name": "Black pepper (1kg)", "category": "Spices & Sauces", "image": "sauces.png", "packaging": "1kg bag", "stock": 0, "price": 15.00},
    {"id": "paprika_powder", "name": "Paprika powder (1kg)", "category": "Spices & Sauces", "image": "sauces.png", "packaging": "1kg bag", "stock": 0, "price": 16.50},
    {"id": "cajun_powder", "name": "Cajun powder (1kg)", "category": "Spices & Sauces", "image": "sauces.png", "packaging": "1kg bag", "stock": 0, "price": 14.00},
    {"id": "cinnamon_powder", "name": "Cinnamon powder (1kg)", "category": "Spices & Sauces", "image": "sauces.png", "packaging": "1kg bag", "stock": 0, "price": 18.00},
    {"id": "arbol_chile", "name": "Arbol chile", "category": "Spices & Sauces", "image": "sauces.png", "packaging": "1kg bag", "stock": 0, "price": 12.00},
    {"id": "guajjilo_chile", "name": "Guajjilo chile", "category": "Spices & Sauces", "image": "sauces.png", "packaging": "1kg bag", "stock": 0, "price": 15.00},
    {"id": "berria_marination", "name": "Berria Marination", "category": "Spices & Sauces", "image": "sauces.png", "packaging": "1 tub", "stock": 0, "price": 24.00},
    
    # Desserts & Sides
    {"id": "apple_pie", "name": "Apple pie (1tin)", "category": "Desserts & Sides", "image": "desserts.png", "packaging": "1 tin", "stock": 0, "price": 11.20},
    {"id": "mango_tin", "name": "Mango (1tin)", "category": "Desserts & Sides", "image": "desserts.png", "packaging": "1 tin", "stock": 0, "price": 9.80},
    {"id": "pinto_beans", "name": "Pinto beans (1 tin)", "category": "Desserts & Sides", "image": "desserts.png", "packaging": "1 tin", "stock": 0, "price": 3.20},
    {"id": "caramel_sauce", "name": "Caramel sauce (bottle)", "category": "Desserts & Sides", "image": "desserts.png", "packaging": "1 bottle", "stock": 0, "price": 4.80},
    {"id": "wet_wipes", "name": "Wet wipes", "category": "Desserts & Sides", "image": "desserts.png", "packaging": "1 pack", "stock": 0, "price": 8.50},

    # Jarritos (24 bottle)
    {"id": "jarritos_lime", "name": "Jarritos Lime", "category": "Drinks (Jarritos)", "image": "drinks.png", "packaging": "24 bottle case", "stock": 0, "price": 32.00},
    {"id": "jarritos_guava", "name": "Jarritos Guava", "category": "Drinks (Jarritos)", "image": "drinks.png", "packaging": "24 bottle case", "stock": 0, "price": 32.00},
    {"id": "jarritos_mango", "name": "Jarritos Mango", "category": "Drinks (Jarritos)", "image": "drinks.png", "packaging": "24 bottle case", "stock": 0, "price": 32.00},
    {"id": "jarritos_cola", "name": "Jarritos Cola", "category": "Drinks (Jarritos)", "image": "drinks.png", "packaging": "24 bottle case", "stock": 0, "price": 32.00},
    {"id": "jarritos_mandarin", "name": "Jarritos Mandarin", "category": "Drinks (Jarritos)", "image": "drinks.png", "packaging": "24 bottle case", "stock": 0, "price": 32.00},
    {"id": "jarritos_pineapple", "name": "Jarritos Pineapple", "category": "Drinks (Jarritos)", "image": "drinks.png", "packaging": "24 bottle case", "stock": 0, "price": 32.00},
    {"id": "jarritos_strawberry", "name": "Jarritos Strawberry", "category": "Drinks (Jarritos)", "image": "drinks.png", "packaging": "24 bottle case", "stock": 0, "price": 32.00},
    
    # Chemicals
    {"id": "griddle_cleaner", "name": "Griddle cleaner 5liter X1", "category": "Chemicals", "image": "chemicals.png", "packaging": "5L container", "stock": 0, "price": 22.00},
    {"id": "sanitizer", "name": "Sanitizer 5liter X1", "category": "Chemicals", "image": "chemicals.png", "packaging": "5L container", "stock": 0, "price": 18.00},
    {"id": "floor_gel", "name": "Floor gel 5liter X1", "category": "Chemicals", "image": "chemicals.png", "packaging": "5L container", "stock": 0, "price": 15.00},
    {"id": "degreaser", "name": "Degreaser 5liter X1", "category": "Chemicals", "image": "chemicals.png", "packaging": "5L container", "stock": 0, "price": 19.50},
]

# Stores list
STORES = ["Evington", "Granby", "Coventry", "Derby", "Nottingham", "Birmingham"]

# In-memory orders dict (store: {item_id: quantity})
# Initialized with the quantities from the spreadsheet
INITIAL_ORDERS = {
    "Evington": {
        "tacos_1kg": 5,
        "nachos_500g": 10,
        "chipotle": 2,
        "maggie_masala": 1,
        "apple_pie": 6,
        "mango_tin": 6,
        "jarritos_lime": 1,
        "jarritos_mango": 1,
        "jarritos_mandarin": 1,
        "jarritos_pineapple": 1,
        "jarritos_strawberry": 1,
        "griddle_cleaner": 1
    },
    "Granby": {
        "tacos_1kg": 85,
        "nachos_500g": 15,
        "chipotle": 2,
        "salsa": 1,
        "apple_pie": 10,
        "mango_tin": 10,
        "caramel_sauce": 1,
        "berria_marination": 2,
        "jarritos_lime": 1,
        "jarritos_mango": 1,
        "jarritos_cola": 1,
        "jarritos_mandarin": 1,
        "jarritos_pineapple": 1
    },
    "Coventry": {},
    "Derby": {
        "tacos_1kg": 85,
        "salsa": 1,
        "mango_tin": 4,
        "jarritos_lime": 2,
        "jarritos_guava": 2,
        "jarritos_mango": 2,
        "jarritos_cola": 2,
        "jarritos_mandarin": 2,
        "jarritos_pineapple": 2,
        "jarritos_strawberry": 2,
        "griddle_cleaner": 1
    },
    "Nottingham": {
        "tacos_1kg": 72,
        "nachos_500g": 30,
        "valentina": 1,
        "chipotle": 3,
        "salsa": 2,
        "apple_pie": 4,
        "mango_tin": 5,
        "caramel_sauce": 1,
        "berria_marination": 3,
        "jarritos_lime": 1,
        "jarritos_strawberry": 1,
        "floor_gel": 1
    },
    "Birmingham": {
        "tacos_1kg": 72,
        "nachos_500g": 5,
        "valentina": 1,
        "habenaro": 1,
        "apple_pie": 10,
        "caramel_sauce": 1,
        "wet_wipes": 2
    }
}

# Live orders state
ORDERS = {store: {item["id"]: 0 for item in ITEMS} for store in STORES}
# Populate initial orders
for store, order_items in INITIAL_ORDERS.items():
    for item_id, qty in order_items.items():
        if item_id in ORDERS[store]:
            ORDERS[store][item_id] = qty

# Live warehouse stock state
WAREHOUSE_STOCK = {item["id"]: item["stock"] for item in ITEMS}

class OrderSubmission(BaseModel):
    store: str
    items: Dict[str, int]  # item_id -> quantity

class StockUpdate(BaseModel):
    item_id: str
    stock: int

class LoginRequest(BaseModel):
    username: str
    password: str

@app.get("/api/inventory")
def get_inventory():
    # Construct inventory items with current live warehouse stock
    items_list = []
    for item in ITEMS:
        item_id = item["id"]
        items_list.append({
            "id": item_id,
            "name": item["name"],
            "category": item["category"],
            "image": item["image"],
            "packaging": item["packaging"],
            "stock": WAREHOUSE_STOCK[item_id],
            "price": item["price"]
        })
    
    return {
        "items": items_list,
        "stores": STORES,
        "orders": ORDERS
    }

@app.post("/api/order")
def submit_order(submission: OrderSubmission):
    if submission.store not in STORES:
        raise HTTPException(status_code=400, detail="Invalid store name")
    
    # Reset orders for this store
    for item_id in WAREHOUSE_STOCK.keys():
        ORDERS[submission.store][item_id] = 0
        
    # Set new order quantities
    for item_id, qty in submission.items.items():
        if item_id not in WAREHOUSE_STOCK:
            raise HTTPException(status_code=400, detail=f"Invalid item ID: {item_id}")
        if qty < 0:
            raise HTTPException(status_code=400, detail="Quantity cannot be negative")
        ORDERS[submission.store][item_id] = qty
        
    return {"status": "success", "message": f"Inventory list submitted for {submission.store}"}

@app.post("/api/stock")
def update_stock(update: StockUpdate):
    if update.item_id not in WAREHOUSE_STOCK:
        raise HTTPException(status_code=400, detail=f"Invalid item ID: {update.item_id}")
    if update.stock < 0:
        raise HTTPException(status_code=400, detail="Stock cannot be negative")
    
    WAREHOUSE_STOCK[update.item_id] = update.stock
    return {"status": "success", "message": "Warehouse stock updated"}

@app.post("/api/login")
def login(req: LoginRequest):
    # Demowise username & password
    if req.username == "admin" and req.password == "muchopicante":
        return {"status": "success", "token": "mucho-secret-token-2026"}
    raise HTTPException(status_code=401, detail="Invalid credentials")

# Serve Frontend SPA
@app.get("/")
def get_index():
    index_path = os.path.join(os.path.dirname(__file__), "static", "index.html")
    if os.path.exists(index_path):
        return FileResponse(index_path)
    raise HTTPException(status_code=404, detail="Frontend index.html not found")

# Serve other static files
app.mount("/static", StaticFiles(directory=os.path.join(os.path.dirname(__file__), "static")), name="static")
