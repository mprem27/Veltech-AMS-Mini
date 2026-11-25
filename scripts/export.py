"""Export one self-contained source project and its built PWA, never private state."""
import argparse, hashlib, json, re, zipfile, os
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
EXCLUDED={'.git','.private','node_modules','.android','.ios','.idea','.dart_tool','dist','__pycache__','.venv','.pytest_cache','uploads','artifacts','downloads','logs','target','.campus-media','.onboarding','.npm-cache','.cache','.gradle','generated','private','out','build','.campus-releases','app-releases','migration-reports'}

def allowed(path):
 relative=path.relative_to(ROOT)
 return not relative.as_posix().startswith('services/moderation/models/') and not path.is_symlink() and not any(part in EXCLUDED or part.startswith('.generated-') for part in relative.parts) and path.name not in {'.progress.md','.env','DELIVERY-MANIFEST.json'} and not path.name.startswith('.env.') and path.suffix.lower() not in {'.iml','.log','.pyc','.zip','.jks','.keystore','.p12','.apk','.aab','.dump','.db','.sqlite','.sqlite3','.bak'} and path.name not in {'config.local.json','local.properties','keystore.properties'}

def source_files():
 # Prune before descent, not after traversing dependencies/private directories.
 # Windows dependency junctions can otherwise add minutes to an export.
 for directory,dirs,names in os.walk(ROOT,followlinks=False):
  parent=Path(directory)
  dirs[:]=[name for name in dirs if name not in EXCLUDED and not name.startswith('.generated-')
           and not (parent/name).is_symlink() and not (parent/name).is_junction()
           and (parent/name).relative_to(ROOT).as_posix()!='services/moderation/models']
  for name in names:
   path=parent/name
   if path.is_file() and not path.is_symlink():yield path

def export_full(destination,include_preview_apk=False):
 version=json.loads((ROOT/'package.json').read_text(encoding='utf-8'))['version']
 dist=ROOT/'frontend/dist'
 if not (dist/'index.html').is_file() or json.loads((dist/'app-build.json').read_text(encoding='utf-8')).get('version')!=version:raise RuntimeError('Build the current frontend before exporting.')
 preview=ROOT/f'android/out/veltech-ams-mini-v{version}-preview.apk'
 if include_preview_apk and not preview.is_file():raise RuntimeError('Build and verify the current preview APK first.')
 files=[path for path in source_files() if allowed(path) or path in {ROOT/'.env.example',ROOT/'.env.production.example',ROOT/'.env.tunnel.example'}]
 files.extend(path for path in dist.rglob('*') if path.is_file() and not path.is_symlink())
 if include_preview_apk:
  with zipfile.ZipFile(preview) as apk:
   if json.loads(apk.read('assets/web/app-build.json')).get('version')!=version:raise RuntimeError('APK web assets are stale.')
   for path in dist.rglob('*'):
    if path.is_file() and apk.read('assets/web/'+path.relative_to(dist).as_posix())!=path.read_bytes():raise RuntimeError('Rebuild the preview APK: web asset mismatch.')
  files.append(preview)
  if preview.with_suffix('.apk.sha256').is_file():files.append(preview.with_suffix('.apk.sha256'))
 destination.mkdir(parents=True,exist_ok=True);output=destination/f'veltech-ams-mini-v{version}.zip'
 manifest={'version':version,'project':'veltech-ams-mini','previewApk':include_preview_apk,'files':[]}
 with zipfile.ZipFile(output,'w',zipfile.ZIP_DEFLATED,compresslevel=9) as archive:
  for path in sorted(set(files)):
   relative=path.relative_to(ROOT).as_posix();data=path.read_bytes()
   if re.search(rb'vtu'+rb'263[0-9]{2}|'+rb'Lo'+rb'@[0-9]{8}',data,re.I):raise RuntimeError('Private account pattern in export')
   archive.writestr('veltech-ams-mini/'+relative,data)
   manifest['files'].append({'path':relative,'bytes':len(data),'sha256':hashlib.sha256(data).hexdigest()})
  archive.writestr('veltech-ams-mini/DELIVERY-MANIFEST.json',json.dumps(manifest,indent=2)+'\n')
 with zipfile.ZipFile(output) as archive:
  if archive.testzip() is not None:raise RuntimeError('ZIP integrity check failed.')
 print(json.dumps({'version':version,'path':str(output),'bytes':output.stat().st_size,'sha256':hashlib.sha256(output.read_bytes()).hexdigest(),'entries':len(manifest['files'])+1},indent=2))

def export(destination, include_preview_apk=False):
 destination.mkdir(parents=True,exist_ok=True)
 source=destination/'veltech-ams-mini-source.zip'
 preview=ROOT/f"android/out/veltech-ams-mini-v{json.loads((ROOT/'package.json').read_text())['version']}-preview.apk"
 preview_member='veltech-ams-mini/android/out/'+preview.name
 if include_preview_apk and not preview.is_file():raise RuntimeError('Build and verify the preview APK first: scripts/android-preview.ps1')
 with zipfile.ZipFile(source,'w',zipfile.ZIP_DEFLATED,compresslevel=9) as archive:
  for path in sorted(source_files()):
   if path.is_file() and (allowed(path) or path in {ROOT/'.env.example',ROOT/'.env.production.example',ROOT/'.env.tunnel.example'}):
    archive.write(path,'veltech-ams-mini/'+path.relative_to(ROOT).as_posix())
  if include_preview_apk:
   archive.write(preview,preview_member)
   if preview.with_suffix('.apk.sha256').is_file():archive.write(preview.with_suffix('.apk.sha256'),preview_member+'.sha256')
 dist=ROOT/'frontend/dist'
 if not (dist/'index.html').is_file():raise RuntimeError('Build frontend first: npm run build')
 mobile=destination/'veltech-ams-mini-web.zip'
 with zipfile.ZipFile(mobile,'w',zipfile.ZIP_DEFLATED,compresslevel=9) as archive:
  for path in sorted(dist.rglob('*')):
   if path.is_file():archive.write(path,'veltech-ams-mini-mobile-web/'+path.relative_to(dist).as_posix())
  archive.writestr('veltech-ams-mini-mobile-web/README.md','# veltech-ams-mini PWA\n\nBuilt static preview. Serve at an HTTPS origin for phone installation; connected accounts need the combined source backend under the same origin. This is not an APK. Private live access requires the combined backend and your own AMS session. See docs/VERIFICATION.md in the source ZIP for verified and unavailable sections.\n')
 guide=destination/'setup-guide.md';guide.write_bytes((ROOT/'README.md').read_bytes())
 # Archive-level guard: no private files, cache copies, symlink dependency trees,
 # machine secrets or the supplied student's identifier/password-shaped literal.
 for package in (source,mobile):
  with zipfile.ZipFile(package) as archive:
   for name in archive.namelist():
    if name not in {preview_member,preview_member+'.sha256'} and any(part in EXCLUDED-{'dist'} for part in Path(name).parts):raise RuntimeError('Excluded member in export')
    data=archive.read(name)
    if re.search(rb'vtu' + rb'263[0-9]{2}|' + rb'Lo' + rb'@[0-9]{8}',data,re.I):raise RuntimeError('Private account pattern in export')
 manifest={'version':json.loads((ROOT/'package.json').read_text())['version'],'project':'veltech-ams-mini','files':[]}
 for path in (source,mobile,guide):
  manifest['files'].append({'name':path.name,'bytes':path.stat().st_size,'sha256':hashlib.sha256(path.read_bytes()).hexdigest()})
 target=destination/'manifest.json';target.write_text(json.dumps(manifest,indent=2)+'\n')
 print(json.dumps(manifest,indent=2))

if __name__=='__main__':
 parser=argparse.ArgumentParser();parser.add_argument('--output',type=Path,default=ROOT.parent/'artifacts');parser.add_argument('--include-preview-apk',action='store_true');parser.add_argument('--single',action='store_true');options=parser.parse_args();(export_full if options.single else export)(options.output,options.include_preview_apk)
