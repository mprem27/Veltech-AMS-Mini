"""Explicit one-time pinned downloads. Runtime inference never downloads models."""
import hashlib,json,os
from pathlib import Path
from huggingface_hub import snapshot_download

MANIFEST=json.loads(Path(__file__).with_name('model_manifest.json').read_text(encoding='utf8'))
def digest(path):
    with path.open('rb') as stream:return hashlib.file_digest(stream,'sha256').hexdigest()

def download(root):
    os.environ['HF_HUB_DISABLE_TELEMETRY']='1'
    root=Path(root).resolve();root.mkdir(parents=True,exist_ok=True)
    receipt={}
    for key,model in MANIFEST.items():
        target=root/key
        snapshot_download(repo_id=model['repo'],revision=model['revision'],local_dir=target,allow_patterns=model['files'])
        missing=[name for name in model['files'] if not (target/name).is_file()]
        if missing:raise RuntimeError('Pinned model download is incomplete: '+key)
        receipt[key]={'repo':model['repo'],'revision':model['revision'],'license':model['license'],'sha256':{name:digest(target/name) for name in model['files']}}
        print('Downloaded pinned '+key+' model.',flush=True)
    (root/'MODEL-RECEIPT.json').write_text(json.dumps(receipt,indent=2)+'\n',encoding='utf8')
if __name__=='__main__':download(os.environ.get('MODERATION_MODELS','models'))
