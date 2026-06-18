from fastapi import FastAPI, APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from contextlib import asynccontextmanager
from passlib.context import CryptContext
from jose import JWTError, jwt
import os
import logging
import uuid
from datetime import datetime, timezone, timedelta
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# Config
MONGO_URL = os.environ['MONGO_URL']
DB_NAME = os.environ['DB_NAME']
JWT_SECRET = os.environ['JWT_SECRET']
JWT_ALGORITHM = os.environ.get('JWT_ALGORITHM', 'HS256')
JWT_EXPIRE_HOURS = int(os.environ.get('JWT_EXPIRE_HOURS', '24'))
ADMIN_EMAIL = os.environ['ADMIN_EMAIL']
ADMIN_PASSWORD = os.environ['ADMIN_PASSWORD']

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security = HTTPBearer()

client = AsyncIOMotorClient(MONGO_URL)
db = client[DB_NAME]

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)


# ===== Models =====
class LoginRequest(BaseModel):
    email: EmailStr
    password: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    email: str

class Checkpoint(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    code: str  # QR code value
    name: str
    description: Optional[str] = ""
    client: Optional[str] = ""
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class CheckpointCreate(BaseModel):
    code: str
    name: str
    description: Optional[str] = ""
    client: Optional[str] = ""

class CheckpointUpdate(BaseModel):
    code: Optional[str] = None
    name: Optional[str] = None
    description: Optional[str] = None
    client: Optional[str] = None

class ScanRecord(BaseModel):
    qr_code: str
    checkpoint_id: Optional[str] = None
    checkpoint_name: Optional[str] = None
    scanned_at: datetime
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    note: Optional[str] = ""
    photo_base64: Optional[str] = None  # stored as data URI / base64

class Round(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    guard_first_name: str
    guard_last_name: str
    guard_employee_id: str
    client_contact: Optional[str] = ""  # phone/email of client
    client_name: Optional[str] = ""
    started_at: datetime
    finished_at: Optional[datetime] = None
    scans: List[ScanRecord] = []
    status: str = "completed"  # completed | in_progress | edited
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class RoundCreate(BaseModel):
    guard_first_name: str
    guard_last_name: str
    guard_employee_id: str
    client_contact: Optional[str] = ""
    client_name: Optional[str] = ""
    started_at: datetime
    finished_at: Optional[datetime] = None
    scans: List[ScanRecord] = []

class RoundUpdate(BaseModel):
    guard_first_name: Optional[str] = None
    guard_last_name: Optional[str] = None
    guard_employee_id: Optional[str] = None
    client_contact: Optional[str] = None
    client_name: Optional[str] = None
    scans: Optional[List[ScanRecord]] = None
    status: Optional[str] = None


# ===== Auth helpers =====
def hash_password(password: str) -> str:
    return pwd_context.hash(password)

def verify_password(plain: str, hashed: str) -> bool:
    return pwd_context.verify(plain, hashed)

def create_access_token(email: str) -> str:
    expire = datetime.now(timezone.utc) + timedelta(hours=JWT_EXPIRE_HOURS)
    payload = {"sub": email, "exp": expire, "role": "admin"}
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

async def get_current_admin(credentials: HTTPAuthorizationCredentials = Depends(security)) -> str:
    token = credentials.credentials
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        email = payload.get("sub")
        if not email or payload.get("role") != "admin":
            raise HTTPException(status_code=401, detail="Não autorizado")
        return email
    except JWTError:
        raise HTTPException(status_code=401, detail="Token inválido ou expirado")


# ===== Lifespan: seed admin and default checkpoints =====
@asynccontextmanager
async def lifespan(app: FastAPI):
    existing = await db.admin_users.find_one({"email": ADMIN_EMAIL})
    if not existing:
        await db.admin_users.insert_one({
            "email": ADMIN_EMAIL,
            "password_hash": hash_password(ADMIN_PASSWORD),
            "created_at": datetime.now(timezone.utc).isoformat(),
        })
        logger.info(f"Admin seeded: {ADMIN_EMAIL}")
    else:
        # Re-set the password in case env changed
        await db.admin_users.update_one(
            {"email": ADMIN_EMAIL},
            {"$set": {"password_hash": hash_password(ADMIN_PASSWORD)}}
        )

    # Seed some demo checkpoints if collection is empty
    cp_count = await db.checkpoints.count_documents({})
    if cp_count == 0:
        seeds = [
            {"id": str(uuid.uuid4()), "code": "RONDA-PT01", "name": "Portão Principal",
             "description": "Entrada principal da fábrica", "client": "Fábrica Demo",
             "created_at": datetime.now(timezone.utc).isoformat()},
            {"id": str(uuid.uuid4()), "code": "RONDA-PT02", "name": "Armazém Norte",
             "description": "Zona de armazém norte", "client": "Fábrica Demo",
             "created_at": datetime.now(timezone.utc).isoformat()},
            {"id": str(uuid.uuid4()), "code": "RONDA-PT03", "name": "Cais de Carga",
             "description": "Cais de carga e descarga", "client": "Fábrica Demo",
             "created_at": datetime.now(timezone.utc).isoformat()},
            {"id": str(uuid.uuid4()), "code": "RONDA-PT04", "name": "Sala de Caldeiras",
             "description": "Sala técnica - caldeiras", "client": "Fábrica Demo",
             "created_at": datetime.now(timezone.utc).isoformat()},
        ]
        await db.checkpoints.insert_many(seeds)
        logger.info("Demo checkpoints seeded.")
    yield
    client.close()


app = FastAPI(lifespan=lifespan)
api_router = APIRouter(prefix="/api")


# ===== Serialization helper =====
def serialize_doc(doc: dict) -> dict:
    if not doc:
        return doc
    doc.pop("_id", None)
    # Convert datetimes to ISO strings
    for k, v in list(doc.items()):
        if isinstance(v, datetime):
            doc[k] = v.isoformat()
    return doc


# ===== Routes =====
@api_router.get("/")
async def root():
    return {"message": "RondaSegura API", "version": "1.0.0"}

@api_router.get("/health")
async def health():
    return {"status": "ok"}


# --- Auth ---
@api_router.post("/auth/login", response_model=TokenResponse)
async def admin_login(payload: LoginRequest):
    user = await db.admin_users.find_one({"email": payload.email.lower()})
    if not user or not verify_password(payload.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Credenciais inválidas")
    token = create_access_token(payload.email.lower())
    return TokenResponse(access_token=token, email=payload.email.lower())

@api_router.get("/auth/me")
async def auth_me(admin_email: str = Depends(get_current_admin)):
    return {"email": admin_email, "role": "admin"}


# --- Checkpoints (read public so guards can list; write admin-only) ---
@api_router.get("/checkpoints", response_model=List[Checkpoint])
async def list_checkpoints():
    docs = await db.checkpoints.find({}, {"_id": 0}).to_list(1000)
    return [Checkpoint(**d) for d in docs]

@api_router.post("/checkpoints", response_model=Checkpoint)
async def create_checkpoint(payload: CheckpointCreate, admin: str = Depends(get_current_admin)):
    existing = await db.checkpoints.find_one({"code": payload.code})
    if existing:
        raise HTTPException(status_code=400, detail="Já existe um ponto com este código QR")
    cp = Checkpoint(**payload.model_dump())
    doc = cp.model_dump()
    doc["created_at"] = doc["created_at"].isoformat()
    await db.checkpoints.insert_one(doc)
    return cp

@api_router.put("/checkpoints/{cp_id}", response_model=Checkpoint)
async def update_checkpoint(cp_id: str, payload: CheckpointUpdate, admin: str = Depends(get_current_admin)):
    update = {k: v for k, v in payload.model_dump().items() if v is not None}
    if not update:
        raise HTTPException(status_code=400, detail="Sem alterações")
    result = await db.checkpoints.update_one({"id": cp_id}, {"$set": update})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Ponto não encontrado")
    doc = await db.checkpoints.find_one({"id": cp_id}, {"_id": 0})
    return Checkpoint(**doc)

@api_router.delete("/checkpoints/{cp_id}")
async def delete_checkpoint(cp_id: str, admin: str = Depends(get_current_admin)):
    res = await db.checkpoints.delete_one({"id": cp_id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Ponto não encontrado")
    return {"ok": True}


# --- Rounds ---
@api_router.post("/rounds", response_model=Round)
async def create_round(payload: RoundCreate):
    r = Round(**payload.model_dump())
    doc = r.model_dump()
    # Convert all datetimes to iso
    doc["created_at"] = doc["created_at"].isoformat()
    doc["started_at"] = doc["started_at"].isoformat() if doc.get("started_at") else None
    doc["finished_at"] = doc["finished_at"].isoformat() if doc.get("finished_at") else None
    for s in doc["scans"]:
        if isinstance(s.get("scanned_at"), datetime):
            s["scanned_at"] = s["scanned_at"].isoformat()
    await db.rounds.insert_one(doc)
    return r

@api_router.get("/rounds")
async def list_rounds(admin: str = Depends(get_current_admin),
                      from_date: Optional[str] = None,
                      to_date: Optional[str] = None,
                      guard: Optional[str] = None):
    query: dict = {}
    if guard:
        query["$or"] = [
            {"guard_first_name": {"$regex": guard, "$options": "i"}},
            {"guard_last_name": {"$regex": guard, "$options": "i"}},
            {"guard_employee_id": {"$regex": guard, "$options": "i"}},
        ]
    if from_date:
        query.setdefault("started_at", {})["$gte"] = from_date
    if to_date:
        query.setdefault("started_at", {})["$lte"] = to_date
    docs = await db.rounds.find(query, {"_id": 0}).sort("created_at", -1).to_list(2000)
    return docs

@api_router.get("/rounds/{round_id}")
async def get_round(round_id: str, admin: str = Depends(get_current_admin)):
    doc = await db.rounds.find_one({"id": round_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Ronda não encontrada")
    return doc

@api_router.put("/rounds/{round_id}")
async def update_round(round_id: str, payload: RoundUpdate, admin: str = Depends(get_current_admin)):
    update = {k: v for k, v in payload.model_dump().items() if v is not None}
    if not update:
        raise HTTPException(status_code=400, detail="Sem alterações")
    if "scans" in update:
        # Normalize datetimes
        for s in update["scans"]:
            if isinstance(s.get("scanned_at"), datetime):
                s["scanned_at"] = s["scanned_at"].isoformat()
    update["status"] = update.get("status", "edited")
    update["updated_at"] = datetime.now(timezone.utc).isoformat()
    res = await db.rounds.update_one({"id": round_id}, {"$set": update})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Ronda não encontrada")
    doc = await db.rounds.find_one({"id": round_id}, {"_id": 0})
    return doc

@api_router.delete("/rounds/{round_id}")
async def delete_round(round_id: str, admin: str = Depends(get_current_admin)):
    res = await db.rounds.delete_one({"id": round_id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Ronda não encontrada")
    return {"ok": True}


# Include router & middleware
app.include_router(api_router)
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)
