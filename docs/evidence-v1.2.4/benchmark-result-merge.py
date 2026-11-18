"""Synthetic CPU comparison; needs academic requirements, no real portal or DB.

Run from the project root with --baseline-file pointing to the prior storage.py.
For this isolated development checkout, --baseline-ref defaults to v1.2.3's commit.
"""
import argparse,copy,hashlib,json,statistics,subprocess,sys,time,types
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'services/academic'))
from bson import ObjectId
from app.services.ams.storage import store_academic_rows

def main():
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--baseline-file',type=Path);parser.add_argument('--baseline-ref',default='75f1c1c6f798d59aa733d1dffd3ae92c6be88780');args=parser.parse_args()
 source=args.baseline_file.read_text(encoding='utf-8-sig') if args.baseline_file else subprocess.check_output(['git','show',args.baseline_ref+':services/academic/app/services/ams/storage.py'],cwd=ROOT,text=True)
 baseline=types.ModuleType('previous_storage');exec(source,baseline.__dict__)
 owner=ObjectId();saved={'_id':owner,'results':[{'courseCode':'CS'+str(n),'semester':'6','resultType':'Test marks','testMark1':'18','testMark2':'22'} for n in range(4000)]}
 incoming={'results':[{'courseCode':'CS'+str(n),'semester':'6','resultType':'Test marks','testMark1':'20'} for n in range(4000)]}
 class Users:
  def __init__(self):self.row=copy.deepcopy(saved)
  def find_one(self,query):return copy.deepcopy(self.row) if query['_id']==owner else None
  def update_one(self,query,update):self.row.update(update['$set']);return types.SimpleNamespace(matched_count=1)
 class Db:
  def __init__(self):self.users=Users()
 def run(fn):
  db=Db();start=time.perf_counter();counts=fn(db,str(owner),incoming);elapsed=(time.perf_counter()-start)*1000
  rows=[{k:v for k,v in row.items() if k!='sourceUpdatedAt'} for row in db.users.row['results']]
  return elapsed,counts,rows
 before=[];after=[]
 for _ in range(3):
  b,bc,br=run(baseline.store_academic_rows);a,ac,ar=run(store_academic_rows);assert bc==ac and br==ar;before.append(b);after.append(a)
 report={'scenario':'4000 fictional result rows, retained complementary marks, in-memory DB adapter; 3 runs, same output excluding verification timestamp','baselineSourceSha256':hashlib.sha256(source.encode()).hexdigest(),'baselineMs':before,'updatedMs':after,'baselineMedianMs':round(statistics.median(before),2),'updatedMedianMs':round(statistics.median(after),2),'outputRows':4000,'interpretation':'Local synthetic merge CPU work only; shared host timing, not university transfer latency or phone frame timing.'}
 (Path(__file__).parent/'synthetic-performance.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8');print(json.dumps(report))
if __name__=='__main__':main()
