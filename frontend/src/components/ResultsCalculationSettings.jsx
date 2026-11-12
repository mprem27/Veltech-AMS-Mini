import {useCampus} from '../context/CampusContext';
import SecondaryResults from './SecondaryResults';
import AcademicRules from './AcademicRules';
import BatchRules from './BatchRules';
import {hasAdminAction} from '../../../shared/admin-access.mjs';
export default function ResultsCalculationSettings({studentProfile={},mode:providedMode='demo'}={}){
 const campus=useCampus(),{data,mode}=campus || {data:{profile:studentProfile},mode:providedMode};
 return <div><SecondaryResults/><AcademicRules profile={data.profile} mode={mode}/><section className="panel settings-section"><h2>GPA, CGPA and attendance</h2><p>Published university values take priority. Calculated GPA uses the points and credits supplied by AMS, or the documented regulation matching your official academic identity.</p><pre style={{whiteSpace:'pre-wrap'}}>GPA = Σ(grade points × course credits) / Σ(course credits){'\n'}CGPA = Σ(all eligible credit points) / Σ(all eligible credits){'\n'}Attendance % = attended classes / conducted classes × 100</pre><p>Missing credits, conflicting repeat attempts and non-credit courses need source confirmation. The attendance eligibility rule depends on your applicable regulation; this app does not assume one common range for every student.</p></section>{hasAdminAction(data.profile,'academics.rules','create') || hasAdminAction(data.profile,'academics.rules','update')?<BatchRules/>:null}</div>;
}
