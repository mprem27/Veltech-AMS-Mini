import {Component} from 'react';
import {RefreshCw,ArrowLeft} from 'lucide-react';
export default class PageBoundary extends Component{
 state={failed:false};
 static getDerivedStateFromError(){return {failed:true};}
 componentDidCatch(error,info){console.error('Campus page could not render',{name:error?.name,componentStack:info?.componentStack});}
 render(){
  if(!this.state.failed)return this.props.children;
  return <section className="panel page-recovery" role="alert"><h1>This page could not open</h1><p>Your account is still signed in. Retry this page or return to your campus home.</p><div className="toolbar"><button type="button" className="button primary" onClick={()=>this.setState({failed:false})}><RefreshCw size={17}/>Retry page</button><a className="button secondary" href="#/home"><ArrowLeft size={17}/>Campus home</a><button type="button" className="text-button" onClick={()=>window.location.reload()}>Reload app</button></div></section>;
 }
}
