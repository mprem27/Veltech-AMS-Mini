"""Evaluate model scores against explicit labels; does not train or alter policy.

Input JSONL: {"scores":{"sexual":0.1},"labels":{"sexual":false}}.
Only explicitly labelled categories are evaluated. No text/media/user IDs are output.
"""
import argparse,json,math
from pathlib import Path
CATEGORIES={'sexual','toxicity','severe_toxicity','profanity','threat','insult','hate','graphic_violence','spam'}
def evaluate(rows,thresholds):
    values={}
    for category,value in thresholds.items():
        threshold=value.get('review') if isinstance(value,dict) else value
        if category not in CATEGORIES or isinstance(threshold,bool) or not isinstance(threshold,(int,float)) or not math.isfinite(threshold) or not 0<=threshold<=1:raise ValueError('Invalid evaluation threshold')
        values[category]=threshold
    if not values:raise ValueError('Supply at least one explicit review threshold')
    counts={key:{'tp':0,'fp':0,'tn':0,'fn':0} for key in values}
    samples=0
    for row in rows:
        if not isinstance(row.get('labels'),dict) or not row['labels']:raise ValueError('Explicit category labels are required')
        samples+=1
        for category,label in row['labels'].items():
            score=row.get('scores',{}).get(category)
            if category not in values or not isinstance(label,bool) or isinstance(score,bool) or not isinstance(score,(int,float)) or not math.isfinite(score) or not 0<=score<=1:raise ValueError('Invalid labelled score')
            predicted=score>=values[category];counts[category]['tp' if predicted and label else 'fp' if predicted else 'fn' if label else 'tn']+=1
    for value in counts.values():
        tp,fp,fn=value['tp'],value['fp'],value['fn'];value.update(precision=tp/(tp+fp) if tp+fp else None,recall=tp/(tp+fn) if tp+fn else None,labelled=sum(value.values()))
    return {'samples':samples,'thresholds':values,'categories':counts,'note':'Evaluation applies only to the supplied labelled set; no universal accuracy or automatic policy change.'}
def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('input',type=Path);parser.add_argument('--thresholds',type=Path,required=True);parser.add_argument('--output',type=Path);args=parser.parse_args()
    with args.input.open(encoding='utf-8') as stream:report=evaluate((json.loads(line) for line in stream if line.strip()),json.loads(args.thresholds.read_text(encoding='utf-8')))
    output=json.dumps(report,indent=2)+'\n'
    if args.output:args.output.write_text(output,encoding='utf-8')
    else:print(output,end='')
if __name__=='__main__':main()
