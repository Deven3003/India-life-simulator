import os, asyncio, json
from collections import defaultdict
from fastapi import FastAPI, Depends, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from sqlalchemy import select
from .database import Base, engine, get_db
from .models import User, Purchase
from .schemas import RegisterIn, LoginIn, PurchaseIn
from .security import hash_password, verify_password, create_token, read_token

Base.metadata.create_all(bind=engine)
app = FastAPI(title="India Life Simulator API", version="0.1.0")
origins = [x.strip() for x in os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",")]
app.add_middleware(CORSMiddleware, allow_origins=origins, allow_credentials=True, allow_methods=["*"], allow_headers=["*"])

CATALOG = {
    "apartment": {"name": "Starter Apartment", "price": 600000, "kind": "property"},
    "plot": {"name": "Residential Plot", "price": 300000, "kind": "property"},
    "car": {"name": "City Car", "price": 250000, "kind": "vehicle"},
    "shop": {"name": "Grocery Shop", "price": 200000, "kind": "business"},
}

def current_user(token: str, db: Session) -> User:
    try:
        uid = read_token(token)
    except ValueError:
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    user = db.get(User, uid)
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return user

@app.get("/health")
def health():
    return {"status": "ok", "service": "india-life-api"}

@app.post("/auth/register")
def register(payload: RegisterIn, db: Session = Depends(get_db)):
    if db.scalar(select(User).where((User.email == payload.email) | (User.username == payload.username))):
        raise HTTPException(status_code=409, detail="Email or username already registered")
    user = User(username=payload.username, email=payload.email, password_hash=hash_password(payload.password), cash=1_000_000)
    db.add(user); db.commit(); db.refresh(user)
    return {"token": create_token(user.id), "player": player_data(user, db)}

@app.post("/auth/login")
def login(payload: LoginIn, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.email == payload.email))
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Incorrect email or password")
    return {"token": create_token(user.id), "player": player_data(user, db)}

def player_data(user: User, db: Session):
    purchases = db.scalars(select(Purchase).where(Purchase.user_id == user.id)).all()
    return {"id": user.id, "username": user.username, "cash": user.cash,
            "assets": [{"key": p.item_key, "name": p.item_name, "price": p.price} for p in purchases]}

@app.get("/me")
def me(token: str, db: Session = Depends(get_db)):
    return player_data(current_user(token, db), db)

@app.get("/world/state")
def world_state(token: str, db: Session = Depends(get_db)):
    user = current_user(token, db)
    return {"player": player_data(user, db), "catalog": CATALOG, "world": "Mumbai-inspired shared city"}

@app.post("/economy/purchase")
def purchase(payload: PurchaseIn, token: str, db: Session = Depends(get_db)):
    user = current_user(token, db)
    item = CATALOG.get(payload.item_key)
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    if db.scalar(select(Purchase).where(Purchase.user_id == user.id, Purchase.item_key == payload.item_key)):
        raise HTTPException(status_code=409, detail="You already own this item")
    if user.cash < item["price"]:
        raise HTTPException(status_code=400, detail="Insufficient virtual cash")
    user.cash -= item["price"]
    db.add(Purchase(user_id=user.id, item_key=payload.item_key, item_name=item["name"], price=item["price"]))
    db.commit(); db.refresh(user)
    return player_data(user, db)

# MVP realtime presence: single-process memory. Use Redis pub/sub before horizontal scaling.
class Hub:
    def __init__(self):
        self.clients = {}
        self.lock = asyncio.Lock()
    async def connect(self, ws, user):
        await ws.accept()
        async with self.lock:
            self.clients[ws] = {"id": user.id, "username": user.username, "x": 0, "z": 0}
        await self.broadcast()
    async def disconnect(self, ws):
        async with self.lock:
            self.clients.pop(ws, None)
        await self.broadcast()
    async def broadcast(self):
        payload = json.dumps({"type": "players", "players": list(self.clients.values())})
        stale = []
        for client in list(self.clients):
            try: await client.send_text(payload)
            except Exception: stale.append(client)
        for client in stale: self.clients.pop(client, None)
    async def update(self, ws, data):
        if ws in self.clients:
            # Clamp coordinates to keep the MVP world bounded.
            self.clients[ws]["x"] = max(-45, min(45, float(data.get("x", 0))))
            self.clients[ws]["z"] = max(-45, min(45, float(data.get("z", 0))))
            await self.broadcast()

hub = Hub()

@app.websocket("/ws")
async def websocket_endpoint(ws: WebSocket, token: str):
    db = next(get_db())
    try:
        user = current_user(token, db)
        await hub.connect(ws, user)
        while True:
            data = await ws.receive_json()
            if data.get("type") == "move":
                await hub.update(ws, data)
    except WebSocketDisconnect:
        await hub.disconnect(ws)
    except Exception:
        try: await ws.close(code=1008)
        except Exception: pass
    finally:
        db.close()
