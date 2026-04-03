from fastapi import FastAPI, APIRouter, HTTPException, UploadFile, File, Header, Query
from fastapi.responses import Response
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
import requests
from emergentintegrations.llm.chat import LlmChat, UserMessage

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Storage setup
STORAGE_URL = "https://integrations.emergentagent.com/objstore/api/v1/storage"
EMERGENT_KEY = os.environ.get("EMERGENT_LLM_KEY")
APP_NAME = "her-universe"
storage_key = None

def init_storage():
    global storage_key
    if storage_key:
        return storage_key
    resp = requests.post(f"{STORAGE_URL}/init", json={"emergent_key": EMERGENT_KEY}, timeout=30)
    resp.raise_for_status()
    storage_key = resp.json()["storage_key"]
    return storage_key

def put_object(path: str, data: bytes, content_type: str) -> dict:
    key = init_storage()
    resp = requests.put(
        f"{STORAGE_URL}/objects/{path}",
        headers={"X-Storage-Key": key, "Content-Type": content_type},
        data=data, timeout=120
    )
    resp.raise_for_status()
    return resp.json()

def get_object(path: str) -> tuple:
    key = init_storage()
    resp = requests.get(
        f"{STORAGE_URL}/objects/{path}",
        headers={"X-Storage-Key": key}, timeout=60
    )
    resp.raise_for_status()
    return resp.content, resp.headers.get("Content-Type", "application/octet-stream")

app = FastAPI()
api_router = APIRouter(prefix="/api")

# ===== MODELS =====

class Task(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    title: str
    duration: int  # in minutes
    priority: str  # light, medium, deep
    deadline: Optional[str] = None
    status: str = "pending"  # pending, in_progress, paused, completed
    time_spent: int = 0  # in seconds
    completion_percent: float = 0.0
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    user_id: str = "default_user"

class TaskCreate(BaseModel):
    title: str
    duration: int
    priority: str
    deadline: Optional[str] = None

class TaskUpdate(BaseModel):
    title: Optional[str] = None
    duration: Optional[int] = None
    priority: Optional[str] = None
    deadline: Optional[str] = None
    status: Optional[str] = None
    time_spent: Optional[int] = None
    completion_percent: Optional[float] = None

class TimerSession(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    task_id: str
    start_time: str
    end_time: Optional[str] = None
    duration: int = 0
    paused_at: Optional[str] = None

class DailyAnalytics(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    date: str
    total_study_time: int = 0  # in seconds
    completed_tasks: int = 0
    focus_score: float = 0.0
    streak: int = 0
    user_id: str = "default_user"

class Memory(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    image_path: Optional[str] = None
    text: str
    date: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    user_id: str = "default_user"

class MemoryCreate(BaseModel):
    text: str
    date: Optional[str] = None

class FileRecord(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    storage_path: str
    original_filename: str
    content_type: str
    size: int
    category: str = "general"
    is_deleted: bool = False
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    user_id: str = "default_user"

class MoodEntry(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    session_id: Optional[str] = None
    mood: str  # sad, neutral, happy, great, amazing
    timestamp: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    notes: Optional[str] = None
    user_id: str = "default_user"

class MoodCreate(BaseModel):
    session_id: Optional[str] = None
    mood: str
    notes: Optional[str] = None

class AIRequest(BaseModel):
    message: str
    context: Optional[dict] = None

class AIResponse(BaseModel):
    response: str
    suggestions: Optional[List[str]] = None

# ===== ENDPOINTS =====

@api_router.get("/")
async def root():
    return {"message": "Welcome to Her Universe"}

# Tasks
@api_router.post("/tasks", response_model=Task)
async def create_task(task: TaskCreate):
    task_dict = task.model_dump()
    task_obj = Task(**task_dict)
    doc = task_obj.model_dump()
    await db.tasks.insert_one(doc)
    return task_obj

@api_router.get("/tasks", response_model=List[Task])
async def get_tasks():
    tasks = await db.tasks.find({"user_id": "default_user"}, {"_id": 0}).to_list(1000)
    return tasks

@api_router.get("/tasks/{task_id}", response_model=Task)
async def get_task(task_id: str):
    task = await db.tasks.find_one({"id": task_id}, {"_id": 0})
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    return task

@api_router.patch("/tasks/{task_id}", response_model=Task)
async def update_task(task_id: str, update: TaskUpdate):
    update_dict = {k: v for k, v in update.model_dump().items() if v is not None}
    if not update_dict:
        raise HTTPException(status_code=400, detail="No fields to update")
    
    result = await db.tasks.update_one({"id": task_id}, {"$set": update_dict})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Task not found")
    
    task = await db.tasks.find_one({"id": task_id}, {"_id": 0})
    return task

@api_router.delete("/tasks/{task_id}")
async def delete_task(task_id: str):
    result = await db.tasks.delete_one({"id": task_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Task not found")
    return {"message": "Task deleted"}

# Analytics
@api_router.get("/analytics/daily")
async def get_daily_analytics(date: Optional[str] = None):
    if not date:
        date = datetime.now(timezone.utc).date().isoformat()
    
    analytics = await db.daily_analytics.find_one({"date": date, "user_id": "default_user"}, {"_id": 0})
    if not analytics:
        # Create default analytics
        analytics = DailyAnalytics(date=date).model_dump()
        await db.daily_analytics.insert_one(analytics)
    return analytics

@api_router.post("/analytics/daily")
async def update_daily_analytics(date: str, total_study_time: int, completed_tasks: int, focus_score: float):
    existing = await db.daily_analytics.find_one({"date": date, "user_id": "default_user"})
    
    if existing:
        await db.daily_analytics.update_one(
            {"date": date, "user_id": "default_user"},
            {"$set": {
                "total_study_time": total_study_time,
                "completed_tasks": completed_tasks,
                "focus_score": focus_score
            }}
        )
    else:
        analytics = DailyAnalytics(
            date=date,
            total_study_time=total_study_time,
            completed_tasks=completed_tasks,
            focus_score=focus_score
        )
        await db.daily_analytics.insert_one(analytics.model_dump())
    
    return {"message": "Analytics updated"}

@api_router.get("/analytics/weekly")
async def get_weekly_analytics():
    today = datetime.now(timezone.utc).date()
    week_ago = today - timedelta(days=7)
    
    analytics = await db.daily_analytics.find(
        {"date": {"$gte": week_ago.isoformat()}, "user_id": "default_user"},
        {"_id": 0}
    ).to_list(100)
    
    return analytics

@api_router.get("/analytics/monthly")
async def get_monthly_analytics():
    today = datetime.now(timezone.utc).date()
    month_ago = today - timedelta(days=30)
    
    analytics = await db.daily_analytics.find(
        {"date": {"$gte": month_ago.isoformat()}, "user_id": "default_user"},
        {"_id": 0}
    ).to_list(100)
    
    return analytics

# Calendar
@api_router.get("/calendar/tasks")
async def get_calendar_tasks(start_date: str, end_date: str):
    tasks = await db.tasks.find(
        {
            "user_id": "default_user",
            "created_at": {"$gte": start_date, "$lte": end_date}
        },
        {"_id": 0}
    ).to_list(1000)
    return tasks

# Files
@api_router.post("/files/upload")
async def upload_file(file: UploadFile = File(...), category: str = "general"):
    ext = file.filename.split(".")[-1] if "." in file.filename else "bin"
    path = f"{APP_NAME}/uploads/default_user/{uuid.uuid4()}.{ext}"
    data = await file.read()
    result = put_object(path, data, file.content_type or "application/octet-stream")
    
    file_record = FileRecord(
        storage_path=result["path"],
        original_filename=file.filename,
        content_type=file.content_type or "application/octet-stream",
        size=result["size"],
        category=category
    )
    await db.files.insert_one(file_record.model_dump())
    
    return file_record.model_dump()

@api_router.get("/files", response_model=List[FileRecord])
async def get_files(category: Optional[str] = None):
    query = {"user_id": "default_user", "is_deleted": False}
    if category:
        query["category"] = category
    
    files = await db.files.find(query, {"_id": 0}).to_list(1000)
    return files

@api_router.get("/files/{file_id}/download")
async def download_file(file_id: str):
    record = await db.files.find_one({"id": file_id, "is_deleted": False}, {"_id": 0})
    if not record:
        raise HTTPException(status_code=404, detail="File not found")
    
    data, content_type = get_object(record["storage_path"])
    return Response(content=data, media_type=record.get("content_type", content_type))

@api_router.delete("/files/{file_id}")
async def delete_file(file_id: str):
    result = await db.files.update_one(
        {"id": file_id},
        {"$set": {"is_deleted": True}}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="File not found")
    return {"message": "File deleted"}

# Memories
@api_router.post("/memories", response_model=Memory)
async def create_memory(memory: MemoryCreate):
    memory_dict = memory.model_dump()
    if not memory_dict.get('date'):
        memory_dict['date'] = datetime.now(timezone.utc).isoformat()
    memory_obj = Memory(**memory_dict)
    doc = memory_obj.model_dump()
    await db.memories.insert_one(doc)
    return memory_obj

@api_router.get("/memories", response_model=List[Memory])
async def get_memories():
    memories = await db.memories.find({"user_id": "default_user"}, {"_id": 0}).sort("date", -1).to_list(1000)
    return memories

@api_router.delete("/memories/{memory_id}")
async def delete_memory(memory_id: str):
    result = await db.memories.delete_one({"id": memory_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Memory not found")
    return {"message": "Memory deleted"}

# Mood
@api_router.post("/mood", response_model=MoodEntry)
async def create_mood_entry(mood: MoodCreate):
    mood_dict = mood.model_dump()
    mood_obj = MoodEntry(**mood_dict)
    doc = mood_obj.model_dump()
    await db.mood_entries.insert_one(doc)
    return mood_obj

@api_router.get("/mood", response_model=List[MoodEntry])
async def get_mood_entries(limit: int = 30):
    moods = await db.mood_entries.find({"user_id": "default_user"}, {"_id": 0}).sort("timestamp", -1).limit(limit).to_list(limit)
    return moods

# AI Assistant
@api_router.post("/ai/chat", response_model=AIResponse)
async def ai_chat(request: AIRequest):
    try:
        # Get user context
        tasks = await db.tasks.find({"user_id": "default_user"}, {"_id": 0}).to_list(100)
        recent_analytics = await db.daily_analytics.find(
            {"user_id": "default_user"},
            {"_id": 0}
        ).sort("date", -1).limit(7).to_list(7)
        recent_moods = await db.mood_entries.find(
            {"user_id": "default_user"},
            {"_id": 0}
        ).sort("timestamp", -1).limit(5).to_list(5)
        
        # Build context
        context_info = f"""You are a supportive, calm, and human-like AI assistant for 'Her Universe', a personal productivity system.
        
Current tasks: {len(tasks)} total tasks
Completed today: {len([t for t in tasks if t.get('status') == 'completed'])}
Recent analytics: {recent_analytics}
Recent moods: {recent_moods}

User message: {request.message}

Provide a warm, encouraging response. Be concise but emotionally supportive. Suggest actionable insights when relevant."""
        
        # Use LLM Chat
        chat = LlmChat(
            api_key=EMERGENT_KEY,
            session_id=f"ai_assistant_{datetime.now(timezone.utc).date().isoformat()}",
            system_message="You are a supportive AI assistant in Her Universe, a personal productivity app. Be warm, encouraging, and concise."
        ).with_model("openai", "gpt-5.2")
        
        user_message = UserMessage(text=context_info)
        response = await chat.send_message(user_message)
        
        return AIResponse(response=response)
    except Exception as e:
        logging.error(f"AI chat error: {e}")
        return AIResponse(
            response="I'm here to support you! How can I help you stay focused today?",
            suggestions=["Review today's tasks", "Check your progress", "Plan tomorrow"]
        )

@api_router.get("/ai/suggestions")
async def get_ai_suggestions():
    try:
        tasks = await db.tasks.find({"user_id": "default_user", "status": "pending"}, {"_id": 0}).to_list(100)
        analytics = await db.daily_analytics.find_one(
            {"user_id": "default_user", "date": datetime.now(timezone.utc).date().isoformat()},
            {"_id": 0}
        )
        
        context = f"""User has {len(tasks)} pending tasks. Today's focus time: {analytics.get('total_study_time', 0) if analytics else 0} seconds.
        
Generate 3 short, actionable suggestions to help them be productive today. Be specific and encouraging."""
        
        chat = LlmChat(
            api_key=EMERGENT_KEY,
            session_id=f"suggestions_{datetime.now(timezone.utc).date().isoformat()}",
            system_message="You are a productivity coach. Generate 3 brief, actionable suggestions."
        ).with_model("openai", "gpt-5.2")
        
        user_message = UserMessage(text=context)
        response = await chat.send_message(user_message)
        
        # Parse response into suggestions
        suggestions = [s.strip() for s in response.split('\n') if s.strip() and not s.strip().startswith('#')]
        suggestions = suggestions[:3] if len(suggestions) >= 3 else suggestions
        
        return {"suggestions": suggestions}
    except Exception as e:
        logging.error(f"AI suggestions error: {e}")
        return {
            "suggestions": [
                "Start with your highest priority task",
                "Take a 5-minute break every hour",
                "Review your goals for tomorrow"
            ]
        }

@api_router.get("/ai/motivation")
async def get_motivation():
    try:
        analytics = await db.daily_analytics.find(
            {"user_id": "default_user"},
            {"_id": 0}
        ).sort("date", -1).limit(7).to_list(7)
        
        recent_moods = await db.mood_entries.find(
            {"user_id": "default_user"},
            {"_id": 0}
        ).sort("timestamp", -1).limit(3).to_list(3)
        
        total_time = sum([a.get('total_study_time', 0) for a in analytics])
        avg_mood = "positive" if recent_moods and all(m.get('mood') in ['happy', 'great', 'amazing'] for m in recent_moods[:2]) else "neutral"
        
        context = f"""User stats: {total_time} seconds of focus this week, mood is {avg_mood}.
        
Generate ONE short, personalized motivational message. Be warm and specific to their progress."""
        
        chat = LlmChat(
            api_key=EMERGENT_KEY,
            session_id=f"motivation_{datetime.now(timezone.utc).isoformat()}",
            system_message="You are a supportive friend providing brief, personal encouragement."
        ).with_model("openai", "gpt-5.2")
        
        user_message = UserMessage(text=context)
        response = await chat.send_message(user_message)
        
        return {"message": response.strip()}
    except Exception as e:
        logging.error(f"Motivation error: {e}")
        return {"message": "You're making progress. Keep going! ✨"}

app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("startup")
async def startup():
    try:
        init_storage()
        logger.info("Storage initialized")
    except Exception as e:
        logger.error(f"Storage init failed: {e}")

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()