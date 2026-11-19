import asyncio,hmac,os,threading,subprocess
from pathlib import Path
from contextlib import asynccontextmanager
from fastapi import FastAPI,Header,HTTPException,Request
from pydantic import BaseModel,ConfigDict,Field,model_validator
from .engine import Engine,Models

engine=None;load_error=None;capacity=threading.BoundedSemaphore(1)
class DependencyError(RuntimeError):pass

def runtime_dependencies():
    for name,var in [('ffmpeg','MODERATION_FFMPEG'),('ffprobe','MODERATION_FFPROBE')]:
        try:subprocess.run([os.getenv(var,name),'-version'],check=True,timeout=10,capture_output=True)
        except (OSError,subprocess.SubprocessError):raise DependencyError('missing_'+name)
    try:result=subprocess.run([os.getenv('MODERATION_TESSERACT','tesseract'),'--list-langs'],check=True,timeout=10,capture_output=True)
    except (OSError,subprocess.SubprocessError):raise DependencyError('missing_tesseract')
    languages=set(result.stdout.decode('utf8',errors='replace').split())
    if not {'eng','tam','hin'}.issubset(languages):raise DependencyError('missing_ocr_languages')

def build_engine():
    runtime_dependencies()
    media=Path(os.getenv('MODERATION_MEDIA_DIR','/media'))
    if not media.is_dir():raise DependencyError('media_unavailable')
    return Engine(Models(os.getenv('MODERATION_MODELS','models')),str(media))

def load_reason(error):
    if isinstance(error,DependencyError):return str(error)
    if isinstance(error,FileNotFoundError):return 'models_missing'
    if str(error) in {'model_revision_mismatch','model_checksum_mismatch'}:return str(error)
    return 'model_load_failed'

async def load_until_ready(stop):
    global engine,load_error
    while not stop.is_set():
        try:
            value=await asyncio.to_thread(build_engine)
            if not stop.is_set():engine=value;load_error=None
            return
        except Exception as error:
            load_error=load_reason(error);print('Local moderation is not ready: '+load_error,flush=True)
        try:await asyncio.wait_for(stop.wait(),timeout=60)
        except TimeoutError:pass

@asynccontextmanager
async def lifespan(app):
    global engine,load_error
    engine=None;load_error='models_loading';stop=asyncio.Event();task=asyncio.create_task(load_until_ready(stop))
    try:yield
    finally:
        stop.set();task.cancel()
        try:await task
        except asyncio.CancelledError:pass
app=FastAPI(title='Private campus moderation',docs_url=None,redoc_url=None,openapi_url=None,lifespan=lifespan)

class Asset(BaseModel):
    model_config=ConfigDict(extra='forbid')
    key:str=Field(pattern=r'^[a-f0-9]{48}$')
    sha256:str=Field(pattern=r'^[a-f0-9]{64}$')
    size:int=Field(ge=1,le=25*1024*1024)
    kind:str=Field(pattern=r'^(image|video)$')
    mime:str=Field(pattern=r'^(image/(jpeg|png|gif|webp)|video/(mp4|webm))$')
    @model_validator(mode='after')
    def matching_type(self):
        if not self.mime.startswith(self.kind+'/'):raise ValueError('Media kind and MIME must match')
        return self
class Scan(BaseModel):
    model_config=ConfigDict(extra='forbid')
    texts:list[str]=Field(default_factory=list,max_length=24)
    assets:list[Asset]=Field(default_factory=list,max_length=20)

@app.middleware('http')
async def bounded_body(request:Request,call_next):
    from starlette.responses import JSONResponse
    try:
        if int(request.headers.get('content-length','0'))>100000:return JSONResponse({'detail':'Request too large'},status_code=413)
    except ValueError:return JSONResponse({'detail':'Invalid length'},status_code=400)
    if request.url.path=='/analyze':
        size=0;chunks=[]
        async for chunk in request.stream():
            size+=len(chunk)
            if size>100000:return JSONResponse({'detail':'Request too large'},status_code=413)
            chunks.append(chunk)
        request._body=b''.join(chunks)
    return await call_next(request)

@app.get('/health')
def health():return {'status':'ready' if engine and len(os.getenv('MODERATION_SERVICE_KEY',''))>=32 else 'not_ready','localInference':True}
@app.get('/ready')
def ready(x_moderation_key:str=Header(default='')):
    secret=os.getenv('MODERATION_SERVICE_KEY','')
    if len(secret)<32 or not hmac.compare_digest(x_moderation_key,secret):raise HTTPException(401,'Authentication required')
    return {'status':'ready' if engine else 'not_ready','reasonCode':None if engine else load_error or 'models_loading','localInference':True}

@app.post('/analyze')
def analyze(body:Scan,x_moderation_key:str=Header(default='')):
    secret=os.getenv('MODERATION_SERVICE_KEY','')
    if len(secret)<32 or not hmac.compare_digest(x_moderation_key,secret):raise HTTPException(401,'Authentication required')
    if not engine:raise HTTPException(503,'Local models are not ready')
    if sum(len(text) for text in body.texts)>16000 or any(len(text)>8000 for text in body.texts):raise HTTPException(413,'Text limit exceeded')
    if not capacity.acquire(blocking=False):raise HTTPException(429,'Worker busy')
    try:return engine.analyze(body.texts,[asset.model_dump() for asset in body.assets])
    except Exception as error:
        print('Local moderation processing failed: '+type(error).__name__,flush=True)
        raise HTTPException(422,'Content checking could not complete')
    finally:capacity.release()
