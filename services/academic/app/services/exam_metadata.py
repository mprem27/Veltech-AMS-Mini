"""Extract only explicitly printed draft metadata. No filename or cohort guessing."""
import re

def schedule_metadata(text):
    lines=[re.sub(r'\s+', ' ', line).strip() for line in str(text or '')[:100_000].splitlines()]
    lines=[line for line in lines if line]
    result={}
    for line in lines[:80]:
        if not result.get('title') and re.search(r'\b(?:examination|exam|test|assessment|schedule|timetable)\b',line,re.I) and not re.search(r'course\s*code|subject\s*code|exam\s*date|start\s*time',line,re.I) and len(line)<=160:
            result['title']=line
        match=re.search(r'\b(?:academic\s*year|academic\s*session|session)\s*[:\-]?\s*(20\d{2})\s*[-–/]\s*(20\d{2}|\d{2})\b',line,re.I)
        if match:
            start=int(match[1]);end=int(match[2]) if len(match[2])==4 else 2000+int(match[2])
            if end==start+1:result['academicYear']=f'{start}–{end}'
        for field,heading,max_length in [('department',r'(?:department|dept\.?|branch)',120),('batch',r'batch',40),('regulation',r'regulation',40)]:
            match=re.search(rf'\b{heading}\s*:\s*([^|;]+)',line,re.I)
            if match:result[field]=match[1].strip()[:max_length]
        match=re.search(r'\bsemester\s*[:\-]\s*(\d{1,2}|[IVX]{1,5})\b',line,re.I)
        if match:result['semester']=match[1]
        match=re.search(r'\b(odd|even)\s+semester\b',line,re.I)
        if match:result['term']=match[0].capitalize()
        match=re.search(r'\b(?:mid[\s-]*term\s*(?:test|exam(?:ination)?)?|unit\s*test|internal\s*(?:assessment|test)|end[\s-]*semester\s*(?:exam(?:ination)?)?|CAT)\s*[-–:]?\s*(?:[IVX]{1,4}|[1-9])?\b',line,re.I)
        if match:result['examType']=match[0].strip()[:80]
    if result.get('semester') and not result.get('term'):result['term']='Semester '+result['semester']
    return result
