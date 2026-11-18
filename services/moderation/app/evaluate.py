"""Offline calibration on an operator-provided licensed, consented JSONL dataset."""
import argparse,json,statistics,time
from pathlib import Path
from .engine import Engine,Models
CATEGORIES=['sexual','toxicity','severe_toxicity','profanity','threat','insult','hate','graphic_violence','spam']
DEFAULTS=dict(zip(CATEGORIES,[.65,.8,.6,.8,.4,.8,.5,.75,.85]))
def metrics(rows,thresholds):
    output={}
    for key in CATEGORIES:
        tp=fp=tn=fn=0
        for row in rows:
            truth=key in row['labels'];prediction=row['scores'].get(key,0)>=thresholds[key]
            if truth and prediction:tp+=1
            elif truth:fn+=1
            elif prediction:fp+=1
            else:tn+=1
        output[key]={'tp':tp,'fp':fp,'tn':tn,'fn':fn,'precision':tp/(tp+fp) if tp+fp else None,'recall':tp/(tp+fn) if tp+fn else None,'falsePositiveRate':fp/(fp+tn) if fp+tn else None,'falseNegativeRate':fn/(fn+tp) if fn+tp else None}
    return output

def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--dataset',required=True);parser.add_argument('--models',required=True);parser.add_argument('--media',required=True);parser.add_argument('--output',required=True);args=parser.parse_args()
    cases=[json.loads(line) for line in Path(args.dataset).read_text(encoding='utf8').splitlines() if line.strip()]
    if not cases:raise ValueError('Supply a licensed labelled evaluation set')
    for case in cases:
        if not case.get('id') or not case.get('license') or not case.get('source') or case.get('split') not in ['calibration','test'] or not isinstance(case.get('labels'),list) or any(label not in CATEGORIES for label in case['labels']):raise ValueError('Each row needs provenance, split and supported human labels')
    if len({case['id'] for case in cases})!=len(cases):raise ValueError('Case identifiers must be unique')
    engine=Engine(Models(args.models),args.media);rows=[]
    for case in cases:
        start=time.perf_counter();result=engine.analyze(case.get('texts',[]),case.get('assets',[]));rows.append({'id':case['id'],'split':case['split'],'labels':case['labels'],'scores':result['scores'],'flags':result['flags'],'coverage':result['coverage'],'seconds':time.perf_counter()-start})
    report={'warning':'Local evaluation only. Scores and sample metrics are not guarantees; similarity triage is not a violence probability. Do not tune on the held-out test split.','cases':len(rows),'results':rows,'splits':{split:{'n':len(subset:=[row for row in rows if row['split']==split]),'defaultThresholdMetrics':metrics(subset,DEFAULTS)} for split in ['calibration','test']},'calibrationSweep':{str(t):metrics([row for row in rows if row['split']=='calibration'],{key:t for key in CATEGORIES}) for t in [.4,.5,.6,.65,.7,.75,.8,.85,.9,.95]},'medianSeconds':statistics.median(row['seconds'] for row in rows)}
    Path(args.output).write_text(json.dumps(report,indent=2)+'\n',encoding='utf8');print(json.dumps({'cases':len(rows),'output':args.output}))
if __name__=='__main__':main()
